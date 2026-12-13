// ===================================================================
// API ROUTE: GET /obra/api/sync/pull?since=<ISO> — cambios del módulo
// ===================================================================
// Contrato de red INTACTO (F-B.6): filas snake_case, timestamps ISO,
// números JS. Sesión de plataforma (o secreto de servicio — pila dual).
// ===================================================================
import { NextResponse } from 'next/server'
import { autorizadoSync } from '@/servidor/controlobra/autorizacion'
import { plataformaConfigurada } from '@/infraestructura/auth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  if (!plataformaConfigurada()) {
    return NextResponse.json(
      {
        error:
          'BETTER_AUTH_SECRET no configurada: sincronización inhabilitada (fail-closed)',
      },
      { status: 503 },
    )
  }
  if (!(await autorizadoSync(request.headers))) {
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
    const { obtenerPrisma } = await import('@/lib/db')
    const { crearRepoPrisma } = await import('@/servidor/controlobra/repo-prisma')
    const { consultarPull } = await import('@suite/modulo-controlobra/servidor')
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
