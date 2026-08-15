// ===================================================================
// API ROUTE: /api/notificaciones/leer-todas
// ===================================================================
// POST -> marca todas las notificaciones del usuario como leídas
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function POST(_request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })

    await db.notificacion.updateMany({
      where: {
        OR: [
          { usuarioId: sesion.usuarioId },
          { usuarioId: null },
        ],
        leida: false,
      },
      data: { leida: true },
    })

    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}
