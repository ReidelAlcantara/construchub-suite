// ===================================================================
// API ROUTE: /api/notificaciones/[id]/leer
// ===================================================================
// POST -> marca una notificación como leída PARA ESTE USUARIO.
//
// SEC-11/BUG-03: antes se actualizaba la fila compartida, así que
// cualquier usuario podía marcar como leída la notificación de otro.
// Ahora: la propia → campo leida; la global (usuarioId null) →
// NotificacionLeida por usuario. Nadie toca la de los demás.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })

    const { id } = await params

    // La notificación debe existir y ser visible para este usuario
    // (propia O global de su ejercicio).
    const notificacion = await db.notificacion.findUnique({
      where: { id },
      select: { usuarioId: true },
    })
    if (!notificacion) {
      return NextResponse.json({ error: 'Notificación no encontrada' }, { status: 404 })
    }
    if (notificacion.usuarioId !== null && notificacion.usuarioId !== sesion.usuarioId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
    }

    if (notificacion.usuarioId === null) {
      // Global: registrar la lectura POR USUARIO (upsert idempotente).
      await db.notificacionLeida.upsert({
        where: { notificacionId_usuarioId: { notificacionId: id, usuarioId: sesion.usuarioId } },
        update: {},
        create: { notificacionId: id, usuarioId: sesion.usuarioId },
      })
    } else {
      // Propia: basta el campo de la fila.
      await db.notificacion.update({
        where: { id },
        data: { leida: true },
      })
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}
