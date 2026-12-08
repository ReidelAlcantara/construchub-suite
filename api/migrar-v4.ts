/**
 * MIGRACIÓN TEMPORAL v4 (2026-12-08) — crear tabla config_items en Neon.
 * Patrón del repo: se despliega, se invoca UNA vez desde producción y se
 * elimina en el commit siguiente (api/schema.sql queda como referencia).
 */
import { neon } from '@neondatabase/serverless'

export const config = { runtime: 'nodejs' }

export default async function handler(_req: any, res: any) {
  const url = process.env.DATABASE_URL
  if (!url) return res.status(500).json({ error: 'DATABASE_URL no configurada' })
  const sql = neon(url)
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS config_items (
        id          UUID PRIMARY KEY,
        tipo        TEXT NOT NULL,
        valor       TEXT NOT NULL,
        descripcion TEXT,
        created_at  TIMESTAMPTZ NOT NULL,
        updated_at  TIMESTAMPTZ NOT NULL,
        rev         BIGINT NOT NULL DEFAULT 1,
        deleted     SMALLINT NOT NULL DEFAULT 0
      )`
    await sql`CREATE INDEX IF NOT EXISTS idx_config_tipo ON config_items (tipo, valor)`
    const filas = await sql`SELECT COUNT(*)::int AS n FROM config_items`
    return res.status(200).json({
      ok: true,
      migracion: 'v4 — config_items creada',
      filas: filas[0]?.n ?? 0,
    })
  } catch (e: any) {
    return res.status(500).json({ error: String(e?.message || e).slice(0, 300) })
  }
}
