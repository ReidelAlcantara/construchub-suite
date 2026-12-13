// ===================================================================
// API ROUTE: POST /obra/api/sync/push — cola LWW del módulo (F-D.4)
// ===================================================================
// El MISMO contrato de red de F-B.6 servido desde el shell, con las
// MISMAS reglas (el núcleo puro viaja en @suite/modulo-controlobra).
// Cambia la AUTORIZACIÓN: sesión de plataforma (o secreto de servicio
// si se fijara — pila dual de transición). 405 implícito (solo POST),
// 503 fail-closed sin BETTER_AUTH_SECRET, lote vacío antes de exigir BD.
// ===================================================================
import { NextResponse } from 'next/server'
import { autorizadoSync } from '@/servidor/controlobra/autorizacion'
import { plataformaConfigurada } from '@/infraestructura/auth'
import type { SyncOpIn } from '@suite/modulo-controlobra/servidor'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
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
    // credencial y BD presentes.
    const { obtenerPrisma } = await import('@/lib/db')
    const { crearRepoPrisma } = await import('@/servidor/controlobra/repo-prisma')
    const { procesarPush } = await import('@suite/modulo-controlobra/servidor')
    const repo = crearRepoPrisma(obtenerPrisma())

    const { applied, results } = await procesarPush(ops, repo)
    return NextResponse.json({ applied, results })
  } catch (e: unknown) {
    const mensaje = e instanceof Error ? e.message : String(e)
    return NextResponse.json({ error: mensaje.slice(0, 300) }, { status: 500 })
  }
}
