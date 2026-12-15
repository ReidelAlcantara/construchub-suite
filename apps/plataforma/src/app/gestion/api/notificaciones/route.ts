// ===================================================================
// API ROUTE: /api/notificaciones
// ===================================================================
// GET -> lista notificaciones del usuario + genera alertas automáticas
//        en tiempo real escaneando anomalías del ejercicio activo.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { generarAlertasAutomaticas } from '@gestion/lib/alertas'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    // === Generar alertas automáticas en background ===
    // NO se espera a que terminen (no await) para no ralentizar la respuesta.
    // Si hay errores, se capturan silenciosamente y se loguean.
    // Las alertas también se ejecutan vía Vercel Cron (misma lógica
    // compartida en src/lib/alertas.ts — FLU-02).
    void generarAlertasAutomaticas(sesion.ejercicioId)
      .catch((err) => {
        console.error('[notificaciones] Error al generar alertas:', err)
      })

    // === Consultar notificaciones del usuario ===
    // Las que tienen usuarioId = null son para todos
    const notificaciones = await db.notificacion.findMany({
      where: {
        OR: [
          { usuarioId: sesion.usuarioId },
          { usuarioId: null },
        ],
        AND: [
          {
            OR: [
              { ejercicioId: sesion.ejercicioId },
              { ejercicioId: null },
            ],
          },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })

    // SEC-11/BUG-03: `leida` se calcula POR USUARIO. Las globales
    // (usuarioId null) se marcan vía NotificacionLeida; las propias,
    // por su campo leida O por NotificacionLeida (compatibilidad).
    const leidasDelUsuario = await db.notificacionLeida.findMany({
      where: { usuarioId: sesion.usuarioId },
      select: { notificacionId: true },
    })
    const idsLeidos = new Set(leidasDelUsuario.map((l) => l.notificacionId))

    const mapeadas = notificaciones.map((n) => ({
      id: n.id,
      tipo: n.tipo,
      titulo: n.titulo,
      mensaje: n.mensaje,
      leida: n.leida || idsLeidos.has(n.id),
      link: n.link,
      refId: n.refId,
      createdAt: n.createdAt.toISOString(),
    }))

    const noLeidas = mapeadas.filter((n) => !n.leida).length

    return NextResponse.json({
      notificaciones: mapeadas,
      noLeidas,
    })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
