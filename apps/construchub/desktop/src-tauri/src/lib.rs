// ===================================================================
// ConstrucHub Desktop — Punto de ensamblado de Tauri
// ===================================================================
// Plugins:
//   - updater  : auto-actualización contra GitHub Releases (firmado)
//   - process  : relanzamiento tras instalar actualizaciones
//   - dialog   : diálogos nativos del updater
//
// Setup:
//   1. Abre/crea la base SQLite en el directorio de datos de la app
//   2. Registra el motor (Arc<Motor>) como estado gestionado
//   3. Lanza el bucle bidireccional de sincronización en background
// ===================================================================

mod commands;
mod db;
mod proxy;
mod sync;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            commands::api_request,
            commands::force_sync,
            commands::sync_status,
            commands::outbox_add,
            commands::outbox_list,
            commands::outbox_delete,
            commands::outbox_retry,
            commands::outbox_clear,
            commands::outbox_count,
            commands::get_audit,
            commands::get_settings,
            commands::set_server_url,
            commands::logout_local,
            // v1.0.4: subida de adjuntos (multipart por trozos base64).
            commands::upload_begin,
            commands::upload_chunk,
            commands::upload_adjunto,
            commands::upload_adjunto_temp,
            commands::upload_abort,
            commands::upload_api_request,
        ])
        .setup(|app| {
            // 1) Base de datos local en el directorio de datos de la app.
            let dir_datos = app
                .path()
                .app_data_dir()
                .map_err(|e| format!("resolver directorio de datos: {e}"))?;
            let conexion = db::init(&dir_datos.join("construchub.db"))?;

            // 2) Motor de proxy + sincronización.
            let motor = proxy::Motor::new(conexion);
            app.manage(motor.clone());

            // 3) Bucle bidireccional en background (tokio de Tauri).
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                sync::run_loop(handle).await;
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error al ejecutar ConstrucHub Desktop");
}
