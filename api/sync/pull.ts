/**
 * API: GET /api/sync/pull?since=<ISO>&obras=<ids> — descarga cambios del servidor
 * al dispositivo (merge LWW local). 'since' = lastPullAt del dispositivo.
 */
import { neon } from '@neondatabase/serverless'

export const config = { runtime: "nodejs" }

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Método no permitido' })
  }
  const url = process.env.DATABASE_URL
  if (!url) return res.status(500).json({ error: 'DATABASE_URL no configurada' })
  const sql = neon(url)

  const since = String(req.query.since || '1970-01-01T00:00:00Z')
  const sinceDate = new Date(since)
  if (isNaN(sinceDate.getTime())) return res.status(400).json({ error: 'parámetro since inválido' })

  try {
    const [obras, partidas, suplementos, certificaciones, lineas, conceptosNormativa, configItems] = await Promise.all([
      sql`SELECT * FROM obras WHERE updated_at > ${sinceDate.toISOString()}`,
      sql`SELECT * FROM partidas WHERE updated_at > ${sinceDate.toISOString()} LIMIT 5000`,
      sql`SELECT * FROM suplementos WHERE updated_at > ${sinceDate.toISOString()}`,
      sql`SELECT * FROM certificaciones WHERE updated_at > ${sinceDate.toISOString()}`,
      sql`SELECT lc.* FROM lineas_cert lc JOIN certificaciones c ON c.id = lc.certificacion_id WHERE c.updated_at > ${sinceDate.toISOString()} AND c.deleted = 0 LIMIT 20000`,
      sql`SELECT * FROM conceptos_normativa WHERE updated_at > ${sinceDate.toISOString()}`,
      sql`SELECT * FROM config_items WHERE updated_at > ${sinceDate.toISOString()}`,
    ])
    return res.status(200).json({
      since: sinceDate.toISOString(),
      serverTime: new Date().toISOString(),
      changes: { obras, partidas, suplementos, certificaciones, lineas, conceptosNormativa, configItems },
    })
  } catch (e: any) {
    return res.status(500).json({ error: String(e?.message || e).slice(0, 300) })
  }
}
