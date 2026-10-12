// ===================================================================
// DB — Esquema SQLite local del motor de sincronización
// ===================================================================
// Cuatro tablas persisten TODO el estado local del desktop:
//
//   response_cache : espejo de las respuestas GET de la API
//                    (clave = ruta+query) → lecturas 100% offline
//   outbox         : cola FIFO de mutaciones creadas sin conexión,
//                    con reintentos y error del servidor registrado
//   audit_log      : auditoría de sincronización (logins, pushes,
//                    pulls, conflictos, cambios de servidor)
//   sync_state     : KV persistente (cookie, usuario, servidor,
//                    última sincronización)
//
// La conexión vive en Arc<Motor> (Mutex) — los guards NUNCA se
// retienen a través de .await (regla de tokio).
// ===================================================================

use rusqlite::Connection;

/// Antigüedad máxima (segundos) para considerar fresca una respuesta
/// cacheada y servir sin tocar la red (deduplica ráfagas de TanStack
/// Query con refetchOnWindowFocus).
pub const CACHE_TTL_SECS: i64 = 15;

pub fn init(ruta_db: &std::path::Path) -> Result<Connection, String> {
    if let Some(dir) = ruta_db.parent() {
        std::fs::create_dir_all(dir).map_err(|e| format!("crear directorio de datos: {e}"))?;
    }
    let conn = Connection::open(ruta_db).map_err(|e| format!("abrir SQLite: {e}"))?;
    conn.execute_batch(
        r#"
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous  = NORMAL;

        CREATE TABLE IF NOT EXISTS response_cache (
            path         TEXT PRIMARY KEY,
            body         TEXT NOT NULL,
            content_type TEXT,
            status       INTEGER NOT NULL,
            fetched_at   INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS outbox (
            id          TEXT PRIMARY KEY,
            method      TEXT NOT NULL,
            path        TEXT NOT NULL,
            body        TEXT,
            descripcion TEXT NOT NULL DEFAULT '',
            modulo      TEXT NOT NULL DEFAULT '',
            created_at  INTEGER NOT NULL,
            attempts    INTEGER NOT NULL DEFAULT 0,
            last_error  TEXT,
            status      TEXT NOT NULL DEFAULT 'pendiente'
        );
        CREATE INDEX IF NOT EXISTS idx_outbox_estado ON outbox(status, created_at);

        CREATE TABLE IF NOT EXISTS audit_log (
            id      INTEGER PRIMARY KEY AUTOINCREMENT,
            ts      INTEGER NOT NULL,
            nivel   TEXT NOT NULL,
            actor   TEXT NOT NULL,
            evento  TEXT NOT NULL,
            detalle TEXT
        );

        CREATE TABLE IF NOT EXISTS sync_state (
            key   TEXT PRIMARY KEY,
            value TEXT
        );
        "#,
    )
    .map_err(|e| format!("migrar esquema SQLite: {e}"))?;
    Ok(conn)
}

// ------------------------ response_cache ------------------------

pub fn cache_get(db: &Connection, path: &str) -> Option<(String, Option<String>, u16)> {
    db.query_row(
        "SELECT body, content_type, status FROM response_cache WHERE path = ?1",
        [path],
        |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, Option<String>>(1)?,
                row.get::<_, u16>(2)?,
            ))
        },
    )
    .ok()
}

pub fn cache_put(
    db: &Connection,
    path: &str,
    body: &str,
    content_type: Option<&str>,
    status: u16,
) -> Result<(), String> {
    db.execute(
        "INSERT INTO response_cache (path, body, content_type, status, fetched_at)
         VALUES (?1, ?2, ?3, ?4, unixepoch())
         ON CONFLICT(path) DO UPDATE SET
           body = excluded.body,
           content_type = excluded.content_type,
           status = excluded.status,
           fetched_at = excluded.fetched_at",
        rusqlite::params![path, body, content_type, status],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// ¿Existe una copia cacheada con menos de `ttl` segundos?
pub fn cache_fresh(db: &Connection, path: &str, ttl: i64) -> bool {
    db.query_row(
        "SELECT (unixepoch() - fetched_at) FROM response_cache WHERE path = ?1",
        [path],
        |row| row.get::<_, i64>(0),
    )
    .map(|edad| edad <= ttl)
    .unwrap_or(false)
}

pub fn cache_clear(db: &Connection) -> Result<usize, String> {
    db.execute("DELETE FROM response_cache", [])
        .map_err(|e| e.to_string())
}

pub fn cache_delete(db: &Connection, path: &str) -> Result<usize, String> {
    db.execute("DELETE FROM response_cache WHERE path = ?1", [path])
        .map_err(|e| e.to_string())
}

pub fn cache_paths(db: &Connection) -> Vec<String> {
    let Ok(mut stmt) = db.prepare("SELECT path FROM response_cache ORDER BY path") else {
        return Vec::new();
    };
    let Ok(filas) = stmt.query_map([], |row| row.get::<_, String>(0)) else {
        return Vec::new();
    };
    filas.filter_map(Result::ok).collect()
}

// ------------------------ outbox ------------------------

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OutboxOp {
    pub id: String,
    pub method: String,
    pub path: String,
    pub body: Option<String>,
    pub descripcion: String,
    pub modulo: String,
    pub created_at: i64,
    pub attempts: i64,
    pub last_error: Option<String>,
    pub status: String,
}

pub fn outbox_add(
    db: &Connection,
    id: &str,
    method: &str,
    path: &str,
    body: Option<&str>,
    descripcion: &str,
    modulo: &str,
) -> Result<(), String> {
    db.execute(
        "INSERT INTO outbox (id, method, path, body, descripcion, modulo, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, unixepoch() * 1000)",
        rusqlite::params![id, method, path, body, descripcion, modulo],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Operaciones pendientes en orden FIFO (las marcadas con error NO
/// se reintentan automáticamente: requieren decisión del usuario o
/// un nuevo login que las reencole).
pub fn outbox_pending(db: &Connection) -> Vec<OutboxOp> {
    let Ok(mut stmt) = db.prepare(
        "SELECT id, method, path, body, descripcion, modulo, created_at, attempts, last_error, status
         FROM outbox WHERE status = 'pendiente' ORDER BY created_at ASC",
    ) else {
        return Vec::new();
    };
    let Ok(filas) = stmt.query_map([], |row| {
        Ok(OutboxOp {
            id: row.get(0)?,
            method: row.get(1)?,
            path: row.get(2)?,
            body: row.get(3)?,
            descripcion: row.get(4)?,
            modulo: row.get(5)?,
            created_at: row.get(6)?,
            attempts: row.get(7)?,
            last_error: row.get(8)?,
            status: row.get(9)?,
        })
    }) else {
        return Vec::new();
    };
    filas.filter_map(Result::ok).collect()
}

pub fn outbox_all(db: &Connection) -> Vec<OutboxOp> {
    let Ok(mut stmt) = db.prepare(
        "SELECT id, method, path, body, descripcion, modulo, created_at, attempts, last_error, status
         FROM outbox ORDER BY created_at ASC",
    ) else {
        return Vec::new();
    };
    let Ok(filas) = stmt.query_map([], |row| {
        Ok(OutboxOp {
            id: row.get(0)?,
            method: row.get(1)?,
            path: row.get(2)?,
            body: row.get(3)?,
            descripcion: row.get(4)?,
            modulo: row.get(5)?,
            created_at: row.get(6)?,
            attempts: row.get(7)?,
            last_error: row.get(8)?,
            status: row.get(9)?,
        })
    }) else {
        return Vec::new();
    };
    filas.filter_map(Result::ok).collect()
}

pub fn outbox_remove(db: &Connection, id: &str) -> Result<(), String> {
    db.execute("DELETE FROM outbox WHERE id = ?1", [id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn outbox_mark(db: &Connection, id: &str, estado: &str, error: Option<&str>) -> Result<(), String> {
    db.execute(
        "UPDATE outbox SET status = ?2, last_error = ?3 WHERE id = ?1",
        rusqlite::params![id, estado, error],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn outbox_attempts_up(db: &Connection, id: &str) -> Result<(), String> {
    db.execute(
        "UPDATE outbox SET attempts = attempts + 1 WHERE id = ?1",
        [id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Reencola las operaciones marcadas con error (se usa tras un login
/// exitoso: p. ej. las que fallaron por sesión expirada).
pub fn outbox_reencolar_errores(db: &Connection) -> Result<usize, String> {
    db.execute(
        "UPDATE outbox SET status = 'pendiente', last_error = NULL WHERE status = 'error'",
        [],
    )
    .map_err(|e| e.to_string())
}

/// v1.43.0: reintenta UNA operación estacionada con error (botón
/// «Reintentar» del diálogo de la cola) — vuelve a 'pendiente' y
/// limpia el último error del servidor.
pub fn outbox_retry(db: &Connection, id: &str) -> Result<(), String> {
    db.execute(
        "UPDATE outbox SET status = 'pendiente', last_error = NULL WHERE id = ?1",
        [id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn outbox_count(db: &Connection) -> i64 {
    db.query_row("SELECT COUNT(*) FROM outbox", [], |row| row.get(0))
        .unwrap_or(0)
}

pub fn outbox_clear(db: &Connection) -> Result<usize, String> {
    db.execute("DELETE FROM outbox", []).map_err(|e| e.to_string())
}

// ------------------------ audit_log ------------------------

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EntradaAuditoria {
    pub ts: i64,
    pub nivel: String,
    pub actor: String,
    pub evento: String,
    pub detalle: Option<String>,
}

pub fn audit_add(
    db: &Connection,
    nivel: &str,
    actor: &str,
    evento: &str,
    detalle: Option<&str>,
) -> Result<(), String> {
    db.execute(
        "INSERT INTO audit_log (ts, nivel, actor, evento, detalle)
         VALUES (unixepoch() * 1000, ?1, ?2, ?3, ?4)",
        rusqlite::params![nivel, actor, evento, detalle],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn audit_list(db: &Connection, limite: i64) -> Vec<EntradaAuditoria> {
    let Ok(mut stmt) = db.prepare(
        "SELECT ts, nivel, actor, evento, detalle FROM audit_log
         ORDER BY id DESC LIMIT ?1",
    ) else {
        return Vec::new();
    };
    let Ok(filas) = stmt.query_map([limite], |row| {
        Ok(EntradaAuditoria {
            ts: row.get(0)?,
            nivel: row.get(1)?,
            actor: row.get(2)?,
            evento: row.get(3)?,
            detalle: row.get(4)?,
        })
    }) else {
        return Vec::new();
    };
    filas.filter_map(Result::ok).collect()
}

// ------------------------ sync_state ------------------------

pub fn state_get(db: &Connection, key: &str) -> Option<String> {
    db.query_row("SELECT value FROM sync_state WHERE key = ?1", [key], |row| {
        row.get::<_, Option<String>>(0)
    })
    .ok()
    .flatten()
}

pub fn state_set(db: &Connection, key: &str, value: Option<&str>) -> Result<(), String> {
    db.execute(
        "INSERT INTO sync_state (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        rusqlite::params![key, value],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}
