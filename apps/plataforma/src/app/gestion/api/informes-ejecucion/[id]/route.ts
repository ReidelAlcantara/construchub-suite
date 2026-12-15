// ===================================================================
// API ROUTE: /api/informes-ejecucion/[id]
// ===================================================================
// DELETE -> retira (soft-delete) un Informe de Ejecución de
// Inversiones de un objeto de obra (v1.23.0). El histórico se
// conserva en BD para auditoría; deja de aparecer en la app.
//
// Seguridad: sesión obligatoria + el informe debe pertenecer al
// ejercicio contable activo (SEC-02) + escrituras bloqueadas si el
// ejercicio está cerrado (SEC-03 · FLU-01).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { informeEjecucionRepository } from '@gestion/data/repositories/informes-ejecucion'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'
import { logger } from '@gestion/lib/logger'

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }

    const { id } = await params
    // SEC-02: el informe debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('informeEjecucionInversion', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    await informeEjecucionRepository.eliminarInforme(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar el informe'
    logger.exception('[API] Error al eliminar informe de ejecución', error)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
