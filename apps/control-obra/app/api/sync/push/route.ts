// ===================================================================
// API ROUTE: POST /api/sync/push — cola LWW hacia el servidor
// ===================================================================
// Port de api/sync/push.ts (función de Vercel) a route handler de Next
// (F-D.2). Contrato de red INTACTO (F-B.6): 405/503/401/200 con la
// misma forma de respuesta; el núcleo sigue en src/servidor/sync.
//
// Reglas (fijadas en src/servidor/sync/logica.ts):
//   1. Orden por jerarquía FK: deletes hijos→padres, upserts padres→hijos.
//   2. Idempotencia real por opId (sync_log).
//   3. Delete = soft-delete (deleted=1, rev+1) para el pull.
//   4. Upsert huérfano → 'skipped', no fallo FK.
//   5. lineas_cert sin rev: delete es purga física.
//
// Seguridad (F-0.1): secreto de servicio en 'x-sync-secret'
// (SYNC_SERVICE_SECRET aquí, VITE_SYNC_SECRET horneada en el cliente
// vía next.config). Sin la variable → 503 fail-closed sin tocar BD.
// ===================================================================
import { NextResponse } from 'next/server'
import { autorizado } from '@/servidor/sync/autorizacion'
import type { SyncOpIn } from '@/servidor/sync/logica'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  if (!process.env.SYNC_SERVICE_SECRET) {
    return NextResponse.json(
      {
        error:
          'SYNC_SERVICE_SECRET no configurada: sincronización inhabilitada (fail-closed)',
      },
      { status: 503 },
    )
  }
  if (!autorizado(request.headers)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const cuerpo = (await request.json().catch(() => null)) as { ops?: SyncOpIn[] } | null
  const ops: SyncOpIn[] = Array.isArray(cuerpo?.ops) ? cuerpo!.ops! : []
  // Lote vacío: responde antes de exigir BD (paridad con la superficie
  // probada desde F-B.6 — el vacío nunca toca la base de datos).
  if (!ops.length) return NextResponse.json({ applied: 0, results: [] })

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'DATABASE_URL no configurada' }, { status: 500 })
  }

  try {
    // Import perezoso: el repositorio Prisma solo se carga con
    // credencial y BD presentes (la superficie de autorización del
    // endpoint es probable sin BD).
    const { obtenerPrisma } = await import('@/servidor/sync/db')
    const { crearRepoPrisma } = await import('@/servidor/sync/repo-prisma')
    const { procesarPush } = await import('@/servidor/sync/logica')
    const repo = crearRepoPrisma(obtenerPrisma())

    const { applied, results } = await procesarPush(ops, repo)
    return NextResponse.json({ applied, results })
  } catch (e: unknown) {
    const mensaje = e instanceof Error ? e.message : String(e)
    return NextResponse.json({ error: mensaje.slice(0, 300) }, { status: 500 })
  }
}
