/**
 * API: GET /api/sync/pull?since=<ISO> — descarga cambios del servidor
 * al dispositivo (merge LWW local). 'since' = lastPullAt del dispositivo.
 *
 * F-B.6: consultas por Prisma 7 en lugar de SELECT * crudo, con el MISMO
 * contrato de red: filas snake_case, timestamps ISO y números JS — el cliente
 * (src/sync/engine.ts) no cambia.
 *
 * Seguridad (F-0.1 del plan de fusión construchub-suite): exige el secreto de
 * servicio en la cabecera 'x-sync-secret' (SYNC_SERVICE_SECRET en el servidor,
 * VITE_SYNC_SECRET horneada en el cliente). Sin la variable configurada
 * responde 503 (fail-closed) y no toca la base de datos. Mitigación mínima
 * hasta la sesión de plataforma (F-D.1).
 */
import { timingSafeEqual } from 'crypto'

export const config = { runtime: "nodejs" }

/**
 * Autorización de servicio (F-0.1): compara la cabecera 'x-sync-secret' con
 * SYNC_SERVICE_SECRET usando comparación en tiempo constante. Falla cerrado.
 */
export function autorizado(req: any): boolean {
  const secreto = process.env.SYNC_SERVICE_SECRET
  if (!secreto) return false
  const crudo = req.headers['x-sync-secret']
  const recibido = Array.isArray(crudo) ? String(crudo[0]) : String(crudo ?? '')
  if (!recibido || recibido.length !== secreto.length) return false
  try {
    return timingSafeEqual(Buffer.from(recibido), Buffer.from(secreto))
  } catch {
    return false
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Método no permitido' })
  }
  if (!process.env.SYNC_SERVICE_SECRET) {
    return res.status(503).json({ error: 'SYNC_SERVICE_SECRET no configurada: sincronización inhabilitada (fail-closed)' })
  }
  if (!autorizado(req)) {
    return res.status(401).json({ error: 'No autorizado' })
  }
  if (!process.env.DATABASE_URL) {
    return res.status(500).json({ error: 'DATABASE_URL no configurada' })
  }
  const since = String(req.query?.since || '1970-01-01T00:00:00Z')
  const sinceDate = new Date(since)
  if (isNaN(sinceDate.getTime())) return res.status(400).json({ error: 'parámetro since inválido' })

  try {
    // Soporte en src/servidor/sync (fuera de api/) con «.js» explícito: la
    // app es ESM y el bundle emite los archivos relativos tal cual.
    const { obtenerPrisma } = await import('../../src/servidor/sync/db.js')
    const { crearRepoPrisma } = await import('../../src/servidor/sync/repo-prisma.js')
    const repo = crearRepoPrisma(obtenerPrisma())
    const { consultarPull } = await import('../../src/servidor/sync/logica.js')
    const changes = await consultarPull(repo, sinceDate)
    return res.status(200).json({
      since: sinceDate.toISOString(),
      serverTime: new Date().toISOString(),
      changes,
    })
  } catch (e: any) {
    return res.status(500).json({ error: String(e?.message || e).slice(0, 300) })
  }
}
