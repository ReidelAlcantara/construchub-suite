// ===================================================================
// API ROUTE: GET /api/sync/pull?since=<ISO> — cambios del servidor
// ===================================================================
// Port de api/sync/pull.ts (función de Vercel) a route handler de Next
// (F-D.2). Contrato de red INTACTO (F-B.6): filas snake_case,
// timestamps ISO, números JS — el cliente (src/sync/engine.ts) no
// cambia. 405 implícito (solo GET exportado), 503/401/400/500 con la
// misma forma de respuesta.
// ===================================================================
import { NextResponse } from 'next/server'
import { autorizado } from '@/servidor/sync/autorizacion'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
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
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'DATABASE_URL no configurada' }, { status: 500 })
  }

  const desde = new URL(request.url).searchParams.get('since') ?? '1970-01-01T00:00:00Z'
  const desdeFecha = new Date(desde)
  if (isNaN(desdeFecha.getTime())) {
    return NextResponse.json({ error: 'parámetro since inválido' }, { status: 400 })
  }

  try {
    const { obtenerPrisma } = await import('@/servidor/sync/db')
    const { crearRepoPrisma } = await import('@/servidor/sync/repo-prisma')
    const { consultarPull } = await import('@/servidor/sync/logica')
    const repo = crearRepoPrisma(obtenerPrisma())

    const changes = await consultarPull(repo, desdeFecha)
    return NextResponse.json({
      since: desdeFecha.toISOString(),
      serverTime: new Date().toISOString(),
      changes,
    })
  } catch (e: unknown) {
    const mensaje = e instanceof Error ? e.message : String(e)
    return NextResponse.json({ error: mensaje.slice(0, 300) }, { status: 500 })
  }
}
