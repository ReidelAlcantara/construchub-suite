// ===================================================================
// SYNC — Bucle bidireccional (push outbox + pull del equipo)
// ===================================================================
// Ciclo (cada 5 min online / 30 s offline, y bajo demanda):
//
//   1. PING      : /api/version (HEAD, 4 s) → estado online
//   2. PUSH      : outbox FIFO → POST/PATCH/DELETE contra la API con
//                  la cookie del usuario
//                    - 2xx  → eliminar de la cola + auditoría
//                    - 401  → marcar 'error' (sesión expirada)
//                    - 4xx  → marcar 'error' con el mensaje del
//                             servidor (rechazo de negocio/conflicto)
//                    - 5xx  → reintentar (attempts+1, queda pendiente)
//                    - red  → parar el ciclo (offline)
//   3. PULL      : re-fetch de TODAS las rutas cacheadas → cambios
//                  del resto del equipo quedan en el espejo local
//   4. EMIT      : evento sync://status → la UI invalida queries
//                  y refresca el contador de pendientes
// ===================================================================

use crate::db::{self, OutboxOp};
use crate::proxy::{ping_servidor, proxy_request, Motor};
use std::sync::Arc;
use tauri::{Emitter, Manager};

const INTERVALO_ONLINE_SEGS: u64 = 300;
const INTERVALO_OFFLINE_SEGS: u64 = 30;

/// Bucle de fondo arrancado en setup(). Vive mientras la app viva.
pub async fn run_loop(app: tauri::AppHandle) {
    let m: Arc<Motor> = app
        .state::<Arc<Motor>>()
        .inner()
        .clone();

    if let Ok(db) = m.db.lock() {
        let _ = db::audit_add(
            &db,
            "info",
            &m.actor.lock().unwrap().clone(),
            "app_inicio",
            Some("Motor de sincronización iniciado"),
        );
    }

    loop {
        let online = ping_servidor(&m).await;
        let cambio = online != m.is_online();
        m.set_online(online);

        if online {
            let _ = ciclo(&m, &app).await;
        } else if cambio {
            emitir_estado(&m, &app, 0, 0, 0);
        }

        let espera = std::time::Duration::from_secs(if m.is_online() {
            INTERVALO_ONLINE_SEGS
        } else {
            INTERVALO_OFFLINE_SEGS
        });

        tokio::select! {
            _ = tokio::time::sleep(espera) => {}
            _ = m.sync_trigger.notified() => {}
        }
    }
}

/// Un ciclo completo (serializado por `syncing`): push + pull + emit.
pub async fn ciclo(m: &Arc<Motor>, app: &tauri::AppHandle) -> crate::proxy::EstadoSync {
    // Esperar a que termine cualquier ciclo en marcha (nunca concurrentes).
    let _guard = m.syncing.lock().await;

    let (exitosas, fallidas, descartadas) = push_outbox(m).await;
    let pulled = pull_all(m).await;
    let ahora = chrono::Utc::now().timestamp_millis();
    m.last_sync_ms.store(ahora, std::sync::atomic::Ordering::Relaxed);

    let resumen = estado_actual(m, exitosas, fallidas, descartadas, pulled);
    emitir_estado_raw(m, app, &resumen);
    resumen
}

/// Empuja la cola FIFO. Devuelve (exitosas, fallidas, descartadas).
async fn push_outbox(m: &Arc<Motor>) -> (u32, u32, u32) {
    let ops: Vec<OutboxOp> = match m.db.lock() {
        Ok(db) => db::outbox_pending(&db),
        Err(_) => return (0, 0, 0),
    };
    if ops.is_empty() {
        return (0, 0, 0);
    }

    let mut exitosas = 0u32;
    let mut fallidas = 0u32;
    let mut descartadas = 0u32;

    for op in ops {
        let url = format!("{}{}", m.url_servidor(), op.path);
        let metodo = match reqwest::Method::from_bytes(op.method.to_uppercase().as_bytes()) {
            Ok(m) => m,
            Err(_) => {
                if let Ok(db) = m.db.lock() {
                    let _ = db::outbox_mark(&db, &op.id, "error", Some("método HTTP inválido"));
                }
                fallidas += 1;
                continue;
            }
        };

        let mut req = m.http.request(metodo, &url).timeout(std::time::Duration::from_secs(30));
        if let Some(cookie) = {
            let valor = m.cookie.lock().unwrap().clone();
            if valor.is_empty() { None } else { Some(format!("construchub_session={valor}")) }
        } {
            req = req.header(reqwest::header::COOKIE, cookie);
        }
        req = req.header("x-construchub-client", concat!("desktop/", env!("CARGO_PKG_VERSION"), " (outbox)"));
        if let Some(cuerpo) = &op.body {
            req = req
                .header(reqwest::header::CONTENT_TYPE, "application/json")
                .body(cuerpo.clone());
        }

        match req.send().await {
            Ok(resp) => {
                let estado = resp.status().as_u16();
                let cuerpo = resp.text().await.unwrap_or_default();
                m.set_online(true);

                if (200..300).contains(&estado) {
                    if let Ok(db) = m.db.lock() {
                        let _ = db::outbox_remove(&db, &op.id);
                        let _ = db::audit_add(
                            &db,
                            "info",
                            &m.actor.lock().unwrap().clone(),
                            "push_ok",
                            Some(&format!("{} → {} {}", op.descripcion, op.method, op.path)),
                        );
                    }
                    exitosas += 1;
                } else if estado == 401 {
                    // Sesión expirada: NO reintentar en bucle. El usuario
                    // debe volver a iniciar sesión (el login las reencola).
                    if let Ok(db) = m.db.lock() {
                        let _ = db::outbox_mark(
                            &db,
                            &op.id,
                            "error",
                            Some("Sesión expirada (401): inicia sesión de nuevo para reintentarla"),
                        );
                        let _ = db::audit_add(
                            &db,
                            "warn",
                            &m.actor.lock().unwrap().clone(),
                            "push_401",
                            Some(&op.descripcion),
                        );
                    }
                    fallidas += 1;
                } else if estado >= 500 {
                    // Servidor con problemas: reintentar en el próximo ciclo.
                    if let Ok(db) = m.db.lock() {
                        let _ = db::outbox_attempts_up(&db, &op.id);
                    }
                    fallidas += 1;
                } else {
                    // 4xx: rechazo de negocio (validación, ejercicio cerrado,
                    // conflicto…) — registrar el mensaje del servidor.
                    let mensaje = extraer_mensaje_error(&cuerpo, estado);

                    // v1.43.0: AUTODESCARTE de huérfanas. Si el servidor
                    // responde 404 o «no encontrada», la entidad de destino
                    // (obra, objeto, vale…) ya no existe y la operación
                    // NUNCA podrá triunfar: se elimina de la cola con
                    // auditoría en vez de quedarse atascada para siempre
                    // (p. ej. mutaciones sobre una obra eliminada).
                    let entidad_ausente = estado == 404
                        || mensaje.to_lowercase().contains("no encontrada")
                        || mensaje.to_lowercase().contains("no encontrado");
                    if entidad_ausente {
                        if let Ok(db) = m.db.lock() {
                            let _ = db::outbox_remove(&db, &op.id);
                            let _ = db::audit_add(
                                &db,
                                "warn",
                                &m.actor.lock().unwrap().clone(),
                                "push_descartada",
                                Some(&format!(
                                    "{} → {} (la entidad ya no existe en el servidor)",
                                    op.descripcion,
                                    mensaje
                                )),
                            );
                        }
                        // Contador propio: una huérfana descartada no es un
                        // «fallo» que estacionar — sale de la cola y punto.
                        descartadas += 1;
                    } else if let Ok(db) = m.db.lock() {
                        let _ = db::outbox_mark(&db, &op.id, "error", Some(&mensaje));
                        let _ = db::audit_add(
                            &db,
                            "warn",
                            &m.actor.lock().unwrap().clone(),
                            "push_rechazado",
                            Some(&format!("{} → {}", op.descripcion, mensaje)),
                        );
                        fallidas += 1;
                    }
                }
            }
            Err(_) => {
                m.set_online(false);
                if let Ok(db) = m.db.lock() {
                    let _ = db::outbox_attempts_up(&db, &op.id);
                }
                fallidas += 1;
                // Red caída: abortar el resto del push (se reintenta luego).
                break;
            }
        }
    }

    (exitosas, fallidas, descartadas)
}

/// Re-fetch de todas las rutas cacheadas (espejo del equipo).
async fn pull_all(m: &Arc<Motor>) -> u32 {
    let rutas: Vec<String> = match m.db.lock() {
        Ok(db) => db::cache_paths(&db),
        Err(_) => return 0,
    };
    if rutas.is_empty() {
        return 0;
    }

    let mut actualizadas = 0u32;
    for ruta in rutas {
        match proxy_request(m, "GET", &ruta, None).await {
            // Solo cuenta lo que vino realmente de la red (no stale).
            Ok(res) if !res.stale && res.status == 200 => actualizadas += 1,
            Ok(_) => {}
            Err(_) => {
                // Red caída a mitad del pull: continuar con lo que haya.
                m.set_online(false);
                break;
            }
        }
    }
    actualizadas
}

// ------------------------ Utilidades ------------------------

fn extraer_mensaje_error(cuerpo: &str, estado: u16) -> String {
    if let Ok(valor) = serde_json::from_str::<serde_json::Value>(cuerpo) {
        if let Some(error) = valor.get("error").and_then(|v| v.as_str()) {
            return error.to_string();
        }
    }
    format!("HTTP {estado}")
}

fn estado_actual(
    m: &Arc<Motor>,
    exitosas: u32,
    fallidas: u32,
    descartadas: u32,
    pulled: u32,
) -> crate::proxy::EstadoSync {
    let pendiente = match m.db.lock() {
        Ok(db) => db::outbox_count(&db),
        Err(_) => 0,
    };
    let last_sync = {
        let ms = m.last_sync_ms.load(std::sync::atomic::Ordering::Relaxed);
        if ms == 0 { None } else { Some(ms) }
    };
    crate::proxy::EstadoSync {
        online: m.is_online(),
        last_sync,
        pending: pendiente,
        pushed: exitosas,
        pulled,
        exitosas,
        fallidas,
        descartadas,
    }
}

fn emitir_estado(
    m: &Arc<Motor>,
    app: &tauri::AppHandle,
    exitosas: u32,
    fallidas: u32,
    descartadas: u32,
) {
    let resumen = estado_actual(m, exitosas, fallidas, descartadas, 0);
    emitir_estado_raw(m, app, &resumen);
}

fn emitir_estado_raw(_m: &Arc<Motor>, app: &tauri::AppHandle, resumen: &crate::proxy::EstadoSync) {
    let _ = app.emit("sync://status", resumen);
}
