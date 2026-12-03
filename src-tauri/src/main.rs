// PreconsNav para escritorio (Tauri 2) — envoltorio nativo de la misma app web
// (ADR-001: una sola base de código; ADR-002: Tauri 2 para Windows).
//
// Responsabilidades del envoltorio: ventana nativa, auto-actualización contra
// el repo público de releases (GitHub Releases) y diálogos nativos. Todo el
// resto (datos, búsqueda, UI) es el mismo frontend de la PWA, funcionando
// offline en el WebView2 (los datos viven en IndexedDB del perfil del WebView).

// Evita la ventana de consola adicional en Windows en builds de release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
use tauri_plugin_updater::UpdaterExt;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Comprobar actualizaciones al arrancar, sin bloquear la ventana.
            // La comprobación es silenciosa: si no hay red o no hay versión
            // nueva, el usuario no nota nada (offline-first, sin fricción).
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = revisar_actualizaciones(handle).await {
                    eprintln!("[actualizaciones] no se pudo comprobar: {e}");
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error al ejecutar PreconsNav");
}

/// Comprueba si hay versión nueva y, si la hay, ofrece instalarla.
/// El manifiesto del updater vive en el repo público de releases (ver
/// tauri.conf.json → plugins.updater).
async fn revisar_actualizaciones(app: tauri::AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let actualizacion = match app.updater_builder().build()?.check().await {
        Ok(alguna) => alguna,   // Some(Update) si hay versión nueva
        Err(e) => {
            // Sin red o sin manifiesto: silencio, la app sigue igual
            eprintln!("[actualizaciones] comprobación fallida: {e}");
            return Ok(());
        }
    };
    let Some(actualizacion) = actualizacion else {
        return Ok(()); // ya está en la última versión
    };

    let pregunta = format!(
        "Hay una nueva versión de PreconsNav ({}). ¿Descargarla e instalarla ahora?",
        actualizacion.version
    );
    let aceptar = app
        .dialog()
        .message(pregunta)
        .buttons(MessageDialogButtons::OkCancelCustom(
            "Instalar ahora".into(),
            "Más tarde".into(),
        ))
        .title("Actualización de PreconsNav")
        .blocking_show();

    if aceptar {
        // Descarga firma verificada (minisign) e instala; reinicia al terminar
        actualizacion.download_and_install(|_, _| {}, || {}).await?;
        app.restart();
    }
    Ok(())
}
