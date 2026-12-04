/**
 * TEMPORAL: aplica el parche v3 del esquema (índices UNIQUE parciales para
 * soft-delete) y sanea la data dañada por el bug de la cola interminable.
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
    ['drop_uq_supl', `ALTER TABLE suplementos DROP CONSTRAINT IF EXISTS suplementos_obra_id_numero_key`],
    ['drop_uq_cert', `ALTER TABLE certificaciones DROP CONSTRAINT IF EXISTS certificaciones_obra_id_numero_key`],
    ['uq_supl_vivo', `CREATE UNIQUE INDEX IF NOT EXISTS uq_supl_obra_numero_vivo ON suplementos (obra_id, numero) WHERE deleted = 0`],
    ['uq_cert_vivo', `CREATE UNIQUE INDEX IF NOT EXISTS uq_cert_obra_numero_vivo ON certificaciones (obra_id, numero) WHERE deleted = 0`],
    // saneamiento: hard-delete físico de filas marcadas deleted=1 (el sync
    // v1.2.0 hacia hard DELETE, asi que NO deberia haber; por si acaso)
    ['sanear_supl', `DELETE FROM suplementos WHERE deleted = 1`],
    ['sanear_cert', `DELETE FROM certificaciones WHERE deleted = 1`],
    ['sanear_partidas', `DELETE FROM partidas WHERE deleted = 1`],
    ['sanear_normativa', `DELETE FROM conceptos_normativa WHERE deleted = 1`],
    ['sanear_obras', `DELETE FROM obras WHERE deleted = 1`],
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
  let verify: any = null
  try {
    verify = {
      idx_vivos: await sql.query(`SELECT indexname FROM pg_indexes WHERE indexname IN ('uq_supl_obra_numero_vivo','uq_cert_obra_numero_vivo')`),
      obras: await sql.query(`SELECT count(*)::int AS n, coalesce(sum(deleted),0)::int AS borradas FROM obras`),
      partidas: await sql.query(`SELECT count(*)::int AS n FROM partidas`),
      sync_log: await sql.query(`SELECT count(*)::int AS n FROM sync_log`),
    }
  } catch (e: any) {
    verify = { error: String(e?.message || e) }
  }
  return res.status(200).json({ results, verify })
}
