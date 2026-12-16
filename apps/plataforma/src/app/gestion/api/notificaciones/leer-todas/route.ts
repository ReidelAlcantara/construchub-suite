// ===================================================================
// API ROUTE: /api/notificaciones/leer-todas
// ===================================================================
// POST -> marca TODAS las notificaciones visibles como leídas PARA
// ESTE USUARIO.
//
// SEC-11/BUG-03: antes el updateMany tocaba también las globales
// (usuarioId null) de la fila compartida → un usuario silenciaba las
// alertas de todo el equipo. Ahora las globales se registran en
// NotificacionLeida por usuario.
// ===================================================================

import { NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function POST() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    // 1) Las PROPIAS no leídas del usuario.
    const propias = await db.notificacion.findMany({
      where: {
        usuarioId: sesion.usuarioId,
        leida: false,
        OR: [
          { ejercicioId: sesion.ejercicioId },
          { ejercicioId: null },
        ],
      },
      select: { id: true },
    })
    if (propias.length > 0) {
      await db.notificacion.updateMany({
        where: { id: { in: propias.map((n) => n.id) } },
        data: { leida: true },
      })
    }

    // 2) Las GLOBALES no leídas por ESTE usuario → NotificacionLeida.
    const globales = await db.notificacion.findMany({
      where: {
        usuarioId: null,
        OR: [
          { ejercicioId: sesion.ejercicioId },
          { ejercicioId: null },
        ],
      },
      select: { id: true },
    })
    if (globales.length > 0) {
      const yaLeidas = await db.notificacionLeida.findMany({
        where: {
          usuarioId: sesion.usuarioId,
          notificacionId: { in: globales.map((n) => n.id) },
        },
        select: { notificacionId: true },
      })
      const leidasSet = new Set(yaLeidas.map((l) => l.notificacionId))
      const pendientes = globales
        .map((n) => n.id)
        .filter((id) => !leidasSet.has(id))
      if (pendientes.length > 0) {
        await db.notificacionLeida.createMany({
          data: pendientes.map((notificacionId) => ({
            notificacionId,
            usuarioId: sesion.usuarioId,
          })),
          skipDuplicates: true,
        })
      }
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    console.error('[notificaciones/leer-todas]:', mensaje)
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}
