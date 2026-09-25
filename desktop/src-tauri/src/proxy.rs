// ===================================================================
// PROXY — Comando api_request + estado del motor
// ===================================================================
// El frontend (el MISMO SPA de la web) llama a fetch('/api/...').
// El interceptor JS (desktop/api-bridge.ts) redirige esas llamadas
// a este comando, que decide:
//
//   GET    online  → proxy al servidor + caché SQLite
//   GET    online  (caché fresca < 15 s) → servir caché (dedupe)
//   GET    offline → servir caché stale (app 100% local) o error
//   POST   online  → proxy directo (el servidor es la fuente de
//   PATCH           verdad y recalcula la lógica de negocio)
//   DELETE offline → Err → el frontend la encola en el outbox
//
// También gestiona el jar de la cookie construchub_session y los
// efectos de login/logout (rotación de usuario → se limpian caché
// y outbox para no cruzar datos entre cuentas).
// ===================================================================

use crate::db;
use serde::Serialize;
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

/// URL del servidor de producción (la web desplegada en Vercel).
pub const SERVIDOR_POR_DEFECTO: &str = "https://construc-hub-nine.vercel.app";

// ------------------------ Resultados ------------------------

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ApiResult {
    pub status: u16,
    pub body: Option<String>,
    pub content_type: Option<String>,
    pub stale: bool,
    pub enqueued: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EstadoSync {
    pub online: bool,
    pub last_sync: Option<i64>,
    pub pending: i64,
    pub pushed: u32,
    pub pulled: u32,
    pub exitosas: u32,
    pub fallidas: u32,
}

// ------------------------ Motor ------------------------

pub struct Motor {
    /// Conexión SQLite (WAL). Los guards NUNCA cruzan un .await.
    pub db: Mutex<rusqlite::Connection>,
    /// Cliente HTTP compartido (rustls, sin dependencias del sistema).
    pub http: reqwest::Client,
    /// URL del servidor con el que sincronizar.
    pub server_url: Mutex<String>,
    /// Valor actual de la cookie construchub_session.
    pub cookie: Mutex<String>,
    /// Nombre del usuario con sesión iniciada (actor de auditoría).
    pub actor: Mutex<String>,
    /// ¿El servidor respondió al último intento?
    pub online: AtomicBool,
    /// Timestamp (ms) del último ping exitoso / ciclo completado.
    pub last_ping_ms: AtomicI64,
    pub last_sync_ms: AtomicI64,
    /// Despierta el bucle de sincronización (tras mutaciones, etc.).
    pub sync_trigger: tokio::sync::Notify,
    /// Serializa los ciclos push+pull (bucle vs force_sync).
    pub syncing: tokio::sync::Mutex<()>,
}

impl Motor {
    pub fn new(conn: rusqlite::Connection) -> Arc<Self> {
        let http = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(8))
            .build()
            .expect("crear cliente HTTP");

        let server_url = db::state_get(&conn, "server_url")
            .unwrap_or_else(|| SERVIDOR_POR_DEFECTO.to_string());
        let cookie = db::state_get(&conn, "cookie").unwrap_or_default();
        let actor = db::state_get(&conn, "user_name").unwrap_or_else(|| "local".to_string());

        Arc::new(Self {
            db: Mutex::new(conn),
            http,
            server_url: Mutex::new(server_url),
            cookie: Mutex::new(cookie),
            actor: Mutex::new(actor),
            online: AtomicBool::new(false),
            last_ping_ms: AtomicI64::new(0),
            last_sync_ms: AtomicI64::new(0),
            sync_trigger: tokio::sync::Notify::new(),
            syncing: tokio::sync::Mutex::new(()),
        })
    }

    pub fn url_servidor(&self) -> String {
        let url = self.server_url.lock().unwrap().clone();
        url.trim_end_matches('/').to_string()
    }

    pub fn is_online(&self) -> bool {
        self.online.load(Ordering::Relaxed)
    }

    pub fn set_online(&self, valor: bool) {
        if valor {
            let ahora = chrono::Utc::now().timestamp_millis();
            self.last_ping_ms.store(ahora, Ordering::Relaxed);
        }
        self.online.store(valor, Ordering::Relaxed);
    }

    /// Cookie de sesión como header, si existe.
    fn header_cookie(&self) -> Option<String> {
        let valor = self.cookie.lock().unwrap().clone();
        if valor.is_empty() {
            None
        } else {
            Some(format!("construchub_session={valor}"))
        }
    }

    fn set_cookie(&self, valor: &str) {
        *self.cookie.lock().unwrap() = valor.to_string();
        if let Ok(db) = self.db.lock() {
            let _ = db::state_set(&db, "cookie", if valor.is_empty() { None } else { Some(valor) });
        }
    }

    fn set_actor(&self, nombre: &str) {
        *self.actor.lock().unwrap() = nombre.to_string();
        if let Ok(db) = self.db.lock() {
            let _ = db::state_set(&db, "user_name", Some(nombre));
        }
    }

    fn actor_actual(&self) -> String {
        self.actor.lock().unwrap().clone()
    }

    /// Efectos del login: rotación de usuario → caché y outbox limpios.
    fn procesar_login(&self, body: &str) {
        let valor: serde_json::Value = serde_json::from_str(body).unwrap_or(serde_json::Value::Null);

        // La API devuelve { usuario: { id, nombre, rol, ... } } o campos planos.
        let id = valor
            .pointer("/usuario/id")
            .or_else(|| valor.pointer("/usuarioId"))
            .or_else(|| valor.get("id"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let nombre = valor
            .pointer("/usuario/nombre")
            .or_else(|| valor.get("nombre"))
            .and_then(|v| v.as_str())
            .unwrap_or("usuario")
            .to_string();

        if let Ok(db) = self.db.lock() {
            let anterior = db::state_get(&db, "last_user").unwrap_or_default();
            if !id.is_empty() && anterior != id {
                // Usuario distinto: nada de datos ni operaciones del anterior.
                let _ = db::cache_clear(&db);
                let _ = db::outbox_clear(&db);
                let _ = db::state_set(&db, "last_user", Some(&id));
                let _ = db::audit_add(
                    &db,
                    "info",
                    &nombre,
                    "login",
                    Some("Caché y outbox rotados (cambio de usuario)"),
                );
            } else {
                let _ = db::audit_add(&db, "info", &nombre, "login", None);
            }
            // Un login exitoso reencola lo que falló por sesión expirada.
            let _ = db::outbox_reencolar_errores(&db);
        }
        self.set_actor(&nombre);
    }

    /// Efectos del logout: cookie fuera + sesión cacheada fuera.
    fn procesar_logout(&self) {
        self.set_cookie("");
        if let Ok(db) = self.db.lock() {
            let _ = db::cache_delete(&db, "/api/auth/session");
            let _ = db::audit_add(&db, "info", &self.actor_actual(), "logout", None);
        }
    }

    /// Extrae construchub_session de un header Set-Cookie (si viene).
    fn extraer_cookie(header: &str) -> Option<String> {
        for par in header.split(';') {
            let par = par.trim();
            if let Some(valor) = par.strip_prefix("construchub_session=") {
                return Some(valor.trim().to_string());
            }
        }
        None
    }
}

// ------------------------ Proxy ------------------------

/// Proxy de una petición /api/* — compartido por el comando del
/// webview y por el bucle de pull.
pub async fn proxy_request(
    m: &Arc<Motor>,
    method: &str,
    path: &str,
    body: Option<&str>,
) -> Result<ApiResult, String> {
    let es_lectura = method.eq_ignore_ascii_case("GET") || method.eq_ignore_ascii_case("HEAD");
    let url = format!("{}{}", m.url_servidor(), path);

    // 1) Lecturas con caché fresca y servidor aparentemente online →
    //    servir directamente (deduplica ráfagas de refetch de la UI).
    if es_lectura && m.is_online() {
        let fresca = {
            match m.db.lock() {
                Ok(db) => db::cache_fresh(&db, path, db::CACHE_TTL_SECS),
                Err(_) => false,
            }
        };
        if fresca {
            if let Ok(db) = m.db.lock() {
                if let Some((cuerpo, ct, estado)) = db::cache_get(&db, path) {
                    return Ok(ApiResult {
                        status: estado,
                        body: Some(cuerpo),
                        content_type: ct,
                        stale: false,
                        enqueued: false,
                    });
                }
            }
        }
    }

    // 2) Construir la petición contra el servidor real.
    let metodo = reqwest::Method::from_bytes(method.to_uppercase().as_bytes())
        .map_err(|e| format!("método HTTP inválido: {e}"))?;

    // RequestBuilder se consume y devuelve (estilo funcional).
    let mut req = m.http.request(metodo, &url).timeout(Duration::from_secs(20));
    if let Some(cookie) = m.header_cookie() {
        req = req.header(reqwest::header::COOKIE, cookie);
    }
    req = req.header("x-construchub-client", concat!("desktop/", env!("CARGO_PKG_VERSION")));
    if let Some(cuerpo) = body {
        if !cuerpo.is_empty() {
            req = req
                .header(reqwest::header::CONTENT_TYPE, "application/json")
                .body(cuerpo.to_string());
        }
    }

    match req.send().await {
        Ok(resp) => {
            let estado = resp.status().as_u16();
            let ct = resp
                .headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .map(|s| s.to_string());
            let set_cookie = resp
                .headers()
                .get(reqwest::header::SET_COOKIE)
                .and_then(|v| v.to_str().ok())
                .map(|s| s.to_string());
            let cuerpo = resp.text().await.map_err(|e| format!("leer respuesta: {e}"))?;

            m.set_online(true);

            // Cookie de sesión (login, cambio de ejercicio).
            if let Some(header) = set_cookie {
                if let Some(valor) = Motor::extraer_cookie(&header) {
                    m.set_cookie(&valor);
                }
            }

            // Efectos especiales de autenticación.
            if !es_lectura && estado < 400 {
                if path == "/api/auth/login" {
                    m.procesar_login(&cuerpo);
                } else if path == "/api/auth/logout" {
                    m.procesar_logout();
                }
            }

            // Espejo local: cachear lecturas exitosas.
            if es_lectura && estado == 200 {
                if let Ok(db) = m.db.lock() {
                    let _ = db::cache_put(&db, path, &cuerpo, ct.as_deref(), estado);
                    // Registrar el actor si es la sesión (mejor trazabilidad).
                    if path == "/api/auth/session" {
                        if let Ok(valor) = serde_json::from_str::<serde_json::Value>(&cuerpo) {
                            if let Some(nombre) = valor.get("nombre").and_then(|v| v.as_str()) {
                                m.set_actor(nombre);
                            }
                        }
                    }
                }
            }

            // Tras una mutación exitosa el servidor tiene datos nuevos:
            // se invalida TODO el espejo (misma semántica que el
            // qc.invalidateQueries() del frontend) y se despierta el
            // bucle de pull.
            if !es_lectura && estado < 400 {
                if let Ok(db) = m.db.lock() {
                    let _ = db::cache_clear(&db);
                }
                m.sync_trigger.notify_one();
            }

            Ok(ApiResult {
                status: estado,
                body: Some(cuerpo),
                content_type: ct,
                stale: false,
                enqueued: false,
            })
        }
        Err(e) => {
            m.set_online(false);
            if es_lectura {
                // Sin red → servir la copia local (stale) si existe.
                if let Ok(db) = m.db.lock() {
                    if let Some((cuerpo, ct, estado)) = db::cache_get(&db, path) {
                        return Ok(ApiResult {
                            status: estado,
                            body: Some(cuerpo),
                            content_type: ct,
                            stale: true,
                            enqueued: false,
                        });
                    }
                }
                Err(format!("sin conexión y sin copia local de {path}"))
            } else {
                // Mutación caída: rechazar como lo haría la red para que
                // la capa OFF-01 del frontend la encole en el outbox.
                Err(format!("red caída: {e}"))
            }
        }
    }
}

// ------------------------ Ping ------------------------

/// Ping ligero a /api/version (HEAD) — devuelve reachable.
pub async fn ping_servidor(m: &Arc<Motor>) -> bool {
    let url = format!("{}/api/version", m.url_servidor());
    match m
        .http
        .request(reqwest::Method::HEAD, &url)
        .timeout(Duration::from_secs(4))
        .send()
        .await
    {
        Ok(resp) => resp.status().as_u16() < 500,
        Err(_) => false,
    }
}
