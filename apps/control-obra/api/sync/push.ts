/**
 * API: POST /api/sync/push — recibe operaciones de la cola local (offline-first).
 * Idempotente por opId; LWW por rev; soft-delete para propagar borrados.
 * Corre en Vercel (Node) con Neon vía Prisma 7 (F-B.6: fin del SQL crudo).
 *
 * Reglas (contrato intacto desde la v1.2.1, fijado en src/servidor/sync/logica.ts):
 *   1. Las ops se procesan ordenadas por jerarquía FK: deletes hijos→padres,
 *      upserts padres→hijos. Así un borrado nunca deja huérfanos y ningún
 *      insert llega sin su padre.
 *   2. Idempotencia real: si el opId ya está en sync_log, se responde
 *      'skipped' sin tocar la BD.
 *   3. Delete = soft-delete (deleted=1, rev+1, updated_at=now) para que el
 *      pull lo propague a otros dispositivos.
 *   4. Upsert huérfano (obra/certificación padre eliminada en el servidor):
 *      se descarta como 'skipped' en vez de fallar por FK para siempre.
 *   5. lineas_cert no tiene columna rev: el check LWW se salta para ella;
 *      su delete es purga física.
 *
 * Seguridad (F-0.1 del plan de fusión construchub-suite):
 *   el endpoint exige el secreto de servicio en la cabecera 'x-sync-secret'
 *   (SYNC_SERVICE_SECRET en el servidor, VITE_SYNC_SECRET horneada en el
 *   cliente). Sin la variable configurada responde 503 (fail-closed) y no
 *   toca la base de datos. Mitigación mínima hasta la sesión de plataforma
 *   (F-D.1).
 */
import { timingSafeEqual } from 'crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
// Soporte en src/servidor/sync (fuera de api/: solo los endpoints son
// funciones de Vercel). «.js» explícito: la app es ESM y el bundle emite los
// archivos relativos sin reescribir el especificador.
import { procesarPush, type SyncOpIn } from '../../src/servidor/sync/logica.js'

export const config = { runtime: "nodejs" }

/**
 * Autorización de servicio (F-0.1): compara la cabecera 'x-sync-secret' con
 * SYNC_SERVICE_SECRET usando comparación en tiempo constante. Falla cerrado.
 */
export function autorizado(req: VercelRequest): boolean {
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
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
  const ops: SyncOpIn[] = Array.isArray((req.body as any)?.ops) ? (req.body as any).ops : []
  if (!ops.length) return res.status(200).json({ applied: 0, results: [] })

  try {
    // Import perezoso: el repositorio Prisma solo se carga con credencial y BD
    // presentes (la superficie de autorización del endpoint es probable sin BD).
    const { obtenerPrisma } = await import('../../src/servidor/sync/db.js')
    const { crearRepoPrisma } = await import('../../src/servidor/sync/repo-prisma.js')
    const repo = crearRepoPrisma(obtenerPrisma())

    const { applied, results } = await procesarPush(ops, repo)
    return res.status(200).json({ applied, results })
  } catch (e: any) {
    return res.status(500).json({ error: String(e?.message || e).slice(0, 300) })
  }
}
