// ===================================================================
// API ROUTE: /api/areas-ejecucion/[id]
// ===================================================================
// PATCH  -> actualiza un área
// DELETE -> elimina un área (y sus hijos en cascada)
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { areaEjecucionRepository } from '@gestion/data/repositories/areas-ejecucion'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  validarPertenenciaHijo,
  validarPertenenciaAdjunto,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    // SEC-02: el recurso debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('areaEjecucion', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const actualizado = await areaEjecucionRepository.actualizarArea(id, body)
    return NextResponse.json({ area: actualizado })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al actualizar área'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    // SEC-02: el recurso debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('areaEjecucion', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    await areaEjecucionRepository.eliminarArea(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al eliminar área'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
