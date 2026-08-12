// ===================================================================
// API ROUTE: /api/version
// ===================================================================
// Devuelve la versión actual de la app. Se usa para detectar
// nuevos deploys y mostrar diálogo de actualización.
// ===================================================================

import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function GET() {
  try {
    // Obtener la versión más reciente de la BD
    const version = await db.appVersion.findFirst({
      orderBy: { deployAt: 'desc' },
    })

    return NextResponse.json({
      version: version?.version ?? '0.0.0',
      deployAt: version?.deployAt ?? null,
      commit: version?.commit ?? null,
    })
  } catch {
    // Si no hay tabla o error, devolver versión por defecto
    return NextResponse.json({
      version: '0.0.0',
      deployAt: null,
      commit: null,
    })
  }
}

// POST: registra una nueva versión (llamado por Vercel postbuild)
export async function POST(request: Request) {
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
