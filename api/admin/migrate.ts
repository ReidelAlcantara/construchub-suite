/**
 * TEMPORAL: aplica api/schema.sql (conceptos_normativa + ALTERs) en Neon.
 * Se llama una vez tras el deploy y se ELIMINA del repo inmediatamente.
 */
import { neon } from '@neondatabase/serverless'

export const config = { runtime: "nodejs" }

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Método no permitido' })
  }
  const url = process.env.DATABASE_URL
  if (!url) return res.status(500).json({ error: 'DATABASE_URL no configurada' })
  const sql = neon(url)

  const ddl: Array<[string, string]> = [
    ['conceptos_normativa', `CREATE TABLE IF NOT EXISTS conceptos_normativa (
      id               UUID PRIMARY KEY,
      obra_id          UUID NOT NULL REFERENCES obras(id) ON DELETE CASCADE,
      origen_documento TEXT NOT NULL,
      numero           TEXT NOT NULL,
      descripcion      TEXT NOT NULL,
      importe_cup      NUMERIC(16,2) NOT NULL DEFAULT 0,
      created_at       TIMESTAMPTZ NOT NULL,
      updated_at       TIMESTAMPTZ NOT NULL,
      rev              BIGINT NOT NULL DEFAULT 1,
      deleted          SMALLINT NOT NULL DEFAULT 0
    )`],
    ['idx_normativa_obra', `CREATE INDEX IF NOT EXISTS idx_normativa_obra ON conceptos_normativa (obra_id, numero)`],
    ['supl_monto_renglones', `ALTER TABLE suplementos ADD COLUMN IF NOT EXISTS monto_renglones_cup NUMERIC(16,2) NOT NULL DEFAULT 0`],
    ['cert_monto_renglones', `ALTER TABLE certificaciones ADD COLUMN IF NOT EXISTS monto_renglones_cup NUMERIC(16,2) NOT NULL DEFAULT 0`],
    ['lineas_codigo_suministro', `ALTER TABLE lineas_cert ADD COLUMN IF NOT EXISTS codigo_suministro TEXT`],
  ]

  const results: Array<{ name: string; ok: boolean; detail?: string }> = []
  for (const [name, q] of ddl) {
    try {
      await sql.query(q)
      results.push({ name, ok: true })
    } catch (e: any) {
      results.push({ name, ok: false, detail: String(e?.message || e).slice(0, 200) })
    }
  }
  // verificación: columnas presentes
  let verify: any = null
  try {
    verify = {
      normativa: await sql.query(`SELECT count(*)::int AS n FROM information_schema.tables WHERE table_name='conceptos_normativa'`),
      supl_cols: await sql.query(`SELECT column_name FROM information_schema.columns WHERE table_name='suplementos' AND column_name='monto_renglones_cup'`),
      cert_cols: await sql.query(`SELECT column_name FROM information_schema.columns WHERE table_name='certificaciones' AND column_name='monto_renglones_cup'`),
      lc_cols: await sql.query(`SELECT column_name FROM information_schema.columns WHERE table_name='lineas_cert' AND column_name='codigo_suministro'`),
    }
  } catch (e: any) {
    verify = { error: String(e?.message || e) }
  }
  return res.status(200).json({ results, verify })
}
