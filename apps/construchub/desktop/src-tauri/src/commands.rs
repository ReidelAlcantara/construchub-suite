// ===================================================================
// COMANDOS — Puente JS ⇄ Motor Rust
// ===================================================================
// api_request : proxy inteligente (caché local / red / outbox)
// force_sync  : ejecuta un ciclo push+pull YA y devuelve el resumen
// sync_status : estado de conexión + pendientes (ping real acotado)
// outbox_*    : gestión de la cola persistente
// get_audit   : auditoría de sincronización
// get/set     : configuración (URL del servidor)
// logout_local: cierre de sesión local sin red
// ===================================================================

use crate::db::{self, EntradaAuditoria, OutboxOp};
use crate::proxy::{self, ApiResult, Motor};
use crate::sync;
use std::sync::Arc;

#[tauri::command]
pub async fn api_request(
    motor: tauri::State<'_, Arc<Motor>>,
    method: String,
    path: String,
    body: Option<String>,
) -> Result<ApiResult, String> {
    let m = motor.inner().clone();
    proxy::proxy_request(&m, &method, &path, body.as_deref()).await
}

// ------------------------ Subida de adjuntos (v1.0.4) ------------------------
// El webview trocea el archivo en base64 (chunk) y el motor lo envía
// como multipart/form-data real. Ver proxy.rs para el detalle.

/// Comienza una subida: registra el buffer y devuelve su id.
#[tauri::command]
pub fn upload_begin(
    motor: tauri::State<'_, Arc<Motor>>,
    nombre: String,
    mime: String,
    total_bytes: usize,
) -> Result<u32, String> {
    let m = motor.inner();
    proxy::upload_begin(m, nombre, mime, total_bytes)
}

/// Añade un trozo (base64). Devuelve los bytes recibidos hasta ahora
/// (para el progreso real de la subida).
#[tauri::command]
pub fn upload_chunk(
    motor: tauri::State<'_, Arc<Motor>>,
    upload_id: u32,
    chunk_base64: String,
) -> Result<u64, String> {
    let m = motor.inner();
    proxy::upload_chunk(m, upload_id, chunk_base64)
}

/// Envía el archivo acumulado a /api/adjuntos (documento existente).
#[tauri::command]
pub async fn upload_adjunto(
    motor: tauri::State<'_, Arc<Motor>>,
    upload_id: u32,
    ref_tipo: String,
    ref_id: String,
) -> Result<ApiResult, String> {
    let m = motor.inner().clone();
    proxy::upload_send(
        &m,
        "/api/adjuntos",
        upload_id,
        vec![("refTipo".into(), ref_tipo), ("refId".into(), ref_id)],
    )
    .await
}

/// Envía el archivo acumulado a /api/adjuntos/temp (subida previa a
/// la creación del documento; luego se commitea por JSON normal).
#[tauri::command]
pub async fn upload_adjunto_temp(
    motor: tauri::State<'_, Arc<Motor>>,
    upload_id: u32,
    carpeta: Option<String>,
) -> Result<ApiResult, String> {
    let m = motor.inner().clone();
    let mut campos: Vec<(String, String)> = Vec::new();
    if let Some(carpeta) = carpeta {
        campos.push(("carpeta".into(), carpeta));
    }
    proxy::upload_send(&m, "/api/adjuntos/temp", upload_id, campos).await
}

/// Descarta una subida en curso (cancelación/limpieza).
#[tauri::command]
pub fn upload_abort(
    motor: tauri::State<'_, Arc<Motor>>,
    upload_id: u32,
) -> Result<(), String> {
    let m = motor.inner();
    proxy::upload_abort(m, upload_id)
}

// ------------------------ Proxy binario (v1.0.7) ------------------------

/// Proxy de una petición /api/* con el cuerpo multipart/binario ya
/// acumulado en un buffer de subida (fetch-multipart-bridge.ts). El
/// content-type del buffer viaja intacto (multipart con boundary).
#[tauri::command]
pub async fn upload_api_request(
    motor: tauri::State<'_, Arc<Motor>>,
    method: String,
    path: String,
    upload_id: u32,
) -> Result<ApiResult, String> {
    let m = motor.inner().clone();
    proxy::upload_api_request(&m, &method, &path, upload_id).await
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResumenSync {
    pub exitosas: u32,
    pub fallidas: u32,
    pub online: bool,
    pub pulled: u32,
    /// v1.43.0: huérfanas eliminadas de la cola (entidad ya no existe).
    pub descartadas: u32,
}

/// Fuerza un ciclo de sincronización inmediato (push + pull).
/// Lo usa el badge de pendientes y el botón "Sincronizar ahora".
#[tauri::command]
pub async fn force_sync(
    motor: tauri::State<'_, Arc<Motor>>,
    app: tauri::AppHandle,
) -> Result<ResumenSync, String> {
    let m = motor.inner().clone();
    let online = proxy::ping_servidor(&m).await;
    m.set_online(online);

    if !online {
        return Ok(ResumenSync { exitosas: 0, fallidas: 0, online: false, pulled: 0, descartadas: 0 });
    }

    let resumen = sync::ciclo(&m, &app).await;
    Ok(ResumenSync {
        exitosas: resumen.exitosas,
        fallidas: resumen.fallidas,
        online: resumen.online,
        pulled: resumen.pulled,
        descartadas: resumen.descartadas,
    })
}

#[tauri::command]
pub async fn sync_status(motor: tauri::State<'_, Arc<Motor>>) -> Result<EstadoPublico, String> {
    let m = motor.inner().clone();

    // Ping real solo si el último lleva > 10 s (evita tormentas de ping).
    let ultimo = m.last_ping_ms.load(std::sync::atomic::Ordering::Relaxed);
    let ahora = chrono::Utc::now().timestamp_millis();
    if ahora - ultimo > 10_000 {
        let online = proxy::ping_servidor(&m).await;
        m.set_online(online);
    }

    let pendiente = match m.db.lock() {
        Ok(db) => db::outbox_count(&db),
        Err(_) => 0,
    };
    let last_sync = {
        let ms = m.last_sync_ms.load(std::sync::atomic::Ordering::Relaxed);
        if ms == 0 { None } else { Some(ms) }
    };

    Ok(EstadoPublico {
        online: m.is_online(),
        last_sync,
        pending: pendiente,
    })
}

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EstadoPublico {
    pub online: bool,
    pub last_sync: Option<i64>,
    pub pending: i64,
}

// ------------------------ Outbox ------------------------

#[tauri::command]
pub fn outbox_add(
    motor: tauri::State<'_, Arc<Motor>>,
    id: String,
    method: String,
    path: String,
    body: Option<String>,
    descripcion: String,
    modulo: String,
) -> Result<(), String> {
    let m = motor.inner();
    let db = m.db.lock().map_err(|e| e.to_string())?;
    db::outbox_add(
        &db,
        &id,
        &method,
        &path,
        body.as_deref(),
        &descripcion,
        &modulo,
    )?;
    let _ = db::audit_add(
        &db,
        "info",
        &m.actor.lock().map_err(|e| e.to_string())?.clone(),
        "encolada",
        Some(&descripcion),
    );
    // Despertar el bucle: quizá la conexión volvió silenciosamente.
    drop(db);
    m.sync_trigger.notify_one();
    Ok(())
}

#[tauri::command]
pub fn outbox_list(motor: tauri::State<'_, Arc<Motor>>) -> Result<Vec<OutboxOp>, String> {
    let m = motor.inner();
    let db = m.db.lock().map_err(|e| e.to_string())?;
    Ok(db::outbox_all(&db))
}

#[tauri::command]
pub fn outbox_delete(motor: tauri::State<'_, Arc<Motor>>, id: String) -> Result<(), String> {
    let m = motor.inner();
    let db = m.db.lock().map_err(|e| e.to_string())?;
    db::outbox_remove(&db, &id)
}

/// v1.43.0: reintenta UNA operación estacionada con error (vuelve a
/// 'pendiente' y limpia el último error) — botón «Reintentar» del
/// diálogo de la cola de sincronización.
#[tauri::command]
pub fn outbox_retry(motor: tauri::State<'_, Arc<Motor>>, id: String) -> Result<(), String> {
    let m = motor.inner();
    let db = m.db.lock().map_err(|e| e.to_string())?;
    db::outbox_retry(&db, &id)?;
    // Despertar el bucle para que la reintente cuanto antes.
    drop(db);
    m.sync_trigger.notify_one();
    Ok(())
}

#[tauri::command]
pub fn outbox_clear(motor: tauri::State<'_, Arc<Motor>>) -> Result<(), String> {
    let m = motor.inner();
    let db = m.db.lock().map_err(|e| e.to_string())?;
    db::outbox_clear(&db).map(|_| ())
}

#[tauri::command]
pub fn outbox_count(motor: tauri::State<'_, Arc<Motor>>) -> Result<i64, String> {
    let m = motor.inner();
    let db = m.db.lock().map_err(|e| e.to_string())?;
    Ok(db::outbox_count(&db))
}

// ------------------------ Auditoría ------------------------

#[tauri::command]
pub fn get_audit(
    motor: tauri::State<'_, Arc<Motor>>,
    limite: Option<i64>,
) -> Result<Vec<EntradaAuditoria>, String> {
    let m = motor.inner();
    let db = m.db.lock().map_err(|e| e.to_string())?;
    Ok(db::audit_list(&db, limite.unwrap_or(200)))
}

// ------------------------ Configuración ------------------------

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Ajustes {
    pub server_url: String,
    pub version: String,
}

#[tauri::command]
pub fn get_settings(motor: tauri::State<'_, Arc<Motor>>) -> Result<Ajustes, String> {
    let m = motor.inner();
    Ok(Ajustes {
        server_url: m.url_servidor(),
        version: env!("CARGO_PKG_VERSION").to_string(),
    })
}

#[tauri::command]
pub fn set_server_url(
    motor: tauri::State<'_, Arc<Motor>>,
    url: String,
) -> Result<(), String> {
    let url = url.trim().trim_end_matches('/').to_string();
    if !url.starts_with("https://") {
        return Err("La URL del servidor debe empezar por https://".to_string());
    }
    let m = motor.inner();
    {
        let mut destino = m.server_url.lock().map_err(|e| e.to_string())?;
        *destino = url.clone();
    }
    let db = m.db.lock().map_err(|e| e.to_string())?;
    db::state_set(&db, "server_url", Some(&url))?;
    let actor = m.actor.lock().map_err(|e| e.to_string())?.clone();
    let _ = db::audit_add(
        &db,
        "warn",
        &actor,
        "servidor_cambiado",
        Some(&url),
    );
    drop(db);
    // Invalidar el espejo: pertenece al servidor anterior.
    if let Ok(db) = m.db.lock() {
        let _ = db::cache_clear(&db);
    }
    m.sync_trigger.notify_one();
    Ok(())
}

/// Cierre de sesión local sin red (para el interceptor 401).
#[tauri::command]
pub fn logout_local(motor: tauri::State<'_, Arc<Motor>>) -> Result<(), String> {
    let m = motor.inner();
    *m.cookie.lock().map_err(|e| e.to_string())? = String::new();
    let db = m.db.lock().map_err(|e| e.to_string())?;
    let _ = db::state_set(&db, "cookie", None);
    let _ = db::cache_delete(&db, "/api/auth/session");
    let actor = m.actor.lock().map_err(|e| e.to_string())?.clone();
    let _ = db::audit_add(&db, "warn", &actor, "logout_local", Some("Sesión cerrada localmente (401)"));
    Ok(())
}
