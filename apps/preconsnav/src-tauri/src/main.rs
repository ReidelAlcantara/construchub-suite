// PreconsNav para escritorio (Tauri 2) — envoltorio nativo de la misma app web
// (ADR-001: una sola base de código; ADR-002: Tauri 2 para Windows).
//
// Responsabilidades del envoltorio: ventana nativa y auto-actualización
// contra el repo público de releases (GitHub Releases). El DIÁLOGO de
// actualización lo muestra la MISMA UI de vidrio de la web (Sección 12):
// este envoltorio solo comprueba el manifiesto (firma minisign contra la
// clave pública de tauri.conf.json) y ofrece dos comandos a la UI:
//
//   - comprobar_actualizacion → {disponible, info{version, notas, fecha}}
//   - instalar_actualizacion  → descarga firmada + progreso por eventos
//     (pn-actualizacion-progreso) + instalación + reinicio.
//
// Al arrancar comprueba en silencio y, si hay novedad, anuncia el evento
// "pn-actualizacion-disponible" (la UI decide si ya fue pospuesta).

// Evita la ventana de consola adicional en Windows en builds de release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Emitter;
use tauri_plugin_updater::UpdaterExt;

/// Información de una versión nueva (para la UI del diálogo).
#[derive(Clone, serde::Serialize)]
struct InfoActualizacion {
    version: String,
    /// Viñetas del CHANGELOG (una por línea) — campo "notes" del manifiesto.
    notas: String,
    fecha: String,
}

/// Respuesta del comando comprobar_actualizacion.
#[derive(serde::Serialize)]
struct ResultadoComprobacion {
    disponible: bool,
    info: Option<InfoActualizacion>,
}

/// Progreso de la descarga emitido a la UI.
#[derive(Clone, serde::Serialize)]
struct ProgresoActualizacion {
    recibidos: u64,
    total: u64,
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            comprobar_actualizacion,
            instalar_actualizacion
        ])
        .setup(|app| {
            // Comprobación silenciosa al arrancar, sin bloquear la ventana:
            // si no hay red o no hay versión nueva, el usuario no nota nada.
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = anunciar_si_hay(handle).await {
                    eprintln!("[actualizaciones] no se pudo comprobar: {e}");
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error al ejecutar PreconsNav");
}

/// Comprueba el manifiesto del updater (ver tauri.conf.json → plugins.updater)
/// y devuelve la información de la versión nueva, si la hay.
///
/// Los errores de red/manifiesto se tragan devolviendo None: la app sigue
/// igual (offline-first, sin fricción).
async fn comprobar(app: &tauri::AppHandle) -> Result<Option<InfoActualizacion>, Box<dyn std::error::Error>> {
    let actualizacion = match app.updater_builder().build()?.check().await {
        Ok(alguna) => alguna, // Some(Update) si hay versión nueva
        Err(e) => {
            // Sin red o sin manifiesto: silencio, la app sigue igual
            eprintln!("[actualizaciones] comprobación fallida: {e}");
            return Ok(None);
        }
    };
    let Some(a) = actualizacion else {
        return Ok(None); // ya está en la última versión
    };
    Ok(Some(InfoActualizacion {
        version: a.version.clone(),
        notas: a.body.clone().unwrap_or_default(),
        fecha: a.date.map(|d| d.to_string()).unwrap_or_default(),
    }))
}

/// Al arrancar: si hay versión nueva, se lo anuncia a la UI (evento).
async fn anunciar_si_hay(app: tauri::AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    if let Some(info) = comprobar(&app).await? {
        app.emit("pn-actualizacion-disponible", info)?;
    }
    Ok(())
}

/// Comprobación manual (botón de Ajustes): la UI decide qué mostrar.
#[tauri::command]
async fn comprobar_actualizacion(
    app: tauri::AppHandle,
) -> Result<ResultadoComprobacion, String> {
    match comprobar(&app).await {
        Ok(info) => Ok(ResultadoComprobacion {
            disponible: info.is_some(),
            info,
        }),
        Err(e) => Err(e.to_string()),
    }
}

/// Descarga el instalador firmado (minisign), lo instala y reinicia la app.
/// El progreso de la descarga llega a la UI por "pn-actualizacion-progreso",
/// y el fin de la descarga por "pn-actualizacion-instalando".
#[tauri::command]
#[allow(unreachable_code)] // restart() no regresa: el Ok(()) queda por si acaso
async fn instalar_actualizacion(app: tauri::AppHandle) -> Result<(), String> {
    let actualizacion = match app.updater_builder().build().map_err(|e| e.to_string())?.check().await {
        Ok(alguna) => alguna,
        Err(e) => return Err(format!("No se pudo comprobar la actualización: {e}")),
    };
    let Some(a) = actualizacion else {
        return Err("No hay versión nueva que instalar".into());
    };

    let handle_progreso = app.clone();
    let handle_instalando = app.clone();
    let mut recibidos = 0u64;
    a.download_and_install(
        move |trozo, total| {
            recibidos += trozo as u64;
            let _ = handle_progreso.emit(
                "pn-actualizacion-progreso",
                ProgresoActualizacion {
                    recibidos,
                    total: total.unwrap_or(0),
                },
            );
        },
        move || {
            let _ = handle_instalando.emit("pn-actualizacion-instalando", ());
        },
    )
    .await
    .map_err(|e| format!("No se pudo descargar/instalar la actualización: {e}"))?;

    // Reinicia la app (el WebView recarga la versión nueva del frontend).
    app.restart();
    Ok(())
}
