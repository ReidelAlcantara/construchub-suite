// ===================================================================
// API ROUTE: /api/areas-ejecucion/[id]/cantidades/[cantidadId]
// ===================================================================
// PATCH  -> actualiza una cantidad
// DELETE -> elimina una cantidad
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
  { params }: { params: Promise<{ id: string; cantidadId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { cantidadId } = await params
    // SEC-02: el recurso hijo se valida a través de su padre.
    const pertenencia = await validarPertenenciaHijo('areaCantidad', cantidadId, 'areaId', 'areaEjecucion', sesion)
    if (!pertenencia.ok) return pertenencia.response
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const input: Record<string, unknown> = { ...body }
    if (body.cantidad !== undefined) input.cantidad = Number(body.cantidad)
    if (body.precioUnit !== undefined) input.precioUnit = Number(body.precioUnit)
    const actualizado = await areaEjecucionRepository.actualizarCantidad(
      cantidadId,
      input,
    )
    return NextResponse.json({ cantidad: actualizado })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al actualizar cantidad'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; cantidadId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { cantidadId } = await params
    // SEC-02: el recurso hijo se valida a través de su padre.
    const pertenencia = await validarPertenenciaHijo('areaCantidad', cantidadId, 'areaId', 'areaEjecucion', sesion)
    if (!pertenencia.ok) return pertenencia.response
    await areaEjecucionRepository.eliminarCantidad(cantidadId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al eliminar cantidad'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
