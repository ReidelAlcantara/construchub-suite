// ===================================================================
// API ROUTE: /api/version
// ===================================================================
// GET  -> versión actual de la app, SIN base de datos (PERF-07).
//         Responde desde la constante compilada VERSION_ACTUAL y se
//         cachea 60 s en el CDN de Vercel. El ping de conectividad
//         del cliente golpea esta ruta cada 30 s por cliente: antes
//         cada ping hacía db.appVersion.findFirst (~2.880 consultas
//         diarias por cliente); ahora ninguna.
// POST -> registra una nueva versión (llamado por el proceso de build
//         con el secreto del cron). Sigue escribiendo en la BD para
//         dejar registro histórico de despliegues.
// ===================================================================

import { NextResponse } from 'next/server'
import { secretosIguales } from '@gestion/lib/secret-compare'
import { db } from '@gestion/lib/db'
import { VERSION_ACTUAL } from '@suite/modulo-construchub/domain/changelog/versions'

const CRON_SECRET = process.env.CRON_SECRET

export async function GET() {
  return NextResponse.json(
    {
      version: VERSION_ACTUAL,
      deployAt: null,
      commit: null,
    },
    // Cacheada en el CDN: el ping (HEAD, cache: no-store) y los GET
    // repetidos no llegan a la función salvo 1 vez por minuto y región.
    {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    },
  )
}

// POST: registra una nueva versión (llamado por el proceso de build
// con el secreto del cron). Protegido: un registro falso dispararía
// el diálogo de actualización en todos los clientes.
export async function POST(request: Request) {
  // === Protección: requiere header Authorization: Bearer <CRON_SECRET> ===
  const authHeader = request.headers.get('authorization')
  const providedSecret = authHeader?.replace('Bearer ', '')
  if (!CRON_SECRET || !secretosIguales(providedSecret, CRON_SECRET)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const { version, commit } = body as { version?: string; commit?: string }

    if (!version) {
      return NextResponse.json({ error: 'Version requerida' }, { status: 400 })
    }

    // Crear registro de versión
    await db.appVersion.create({
      data: {
        version,
        commit: commit ?? null,
      },
    })

    return NextResponse.json({ ok: true, version })
  } catch (error) {
    return NextResponse.json({ error: 'Error al registrar versión' }, { status: 500 })
  }
}
