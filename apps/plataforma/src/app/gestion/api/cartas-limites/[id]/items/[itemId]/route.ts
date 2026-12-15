// ===================================================================
// API ROUTE: /api/cartas-limites/[id]/items/[itemId]
// ===================================================================
// PATCH  -> actualiza un ítem
// DELETE -> elimina un ítem
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { cartaLimiteRepository } from '@gestion/data/repositories/cartas-limites'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  validarPertenenciaHijo,
  validarPertenenciaAdjunto,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { itemId } = await params
    // SEC-02: el recurso hijo se valida a través de su padre.
    const pertenencia = await validarPertenenciaHijo('cartaLimiteItem', itemId, 'cartaLimiteId', 'cartaLimite', sesion)
    if (!pertenencia.ok) return pertenencia.response
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const input: Record<string, unknown> = { ...body }
    if (body.cantidad !== undefined) input.cantidad = Number(body.cantidad)
    if (body.precioUnit !== undefined) input.precioUnit = Number(body.precioUnit)
    const actualizado = await cartaLimiteRepository.actualizarItem(
      itemId,
      input,
    )
    return NextResponse.json({ item: actualizado })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al actualizar ítem'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { itemId } = await params
    // SEC-02: el recurso hijo se valida a través de su padre.
    const pertenencia = await validarPertenenciaHijo('cartaLimiteItem', itemId, 'cartaLimiteId', 'cartaLimite', sesion)
    if (!pertenencia.ok) return pertenencia.response
    await cartaLimiteRepository.eliminarItem(itemId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al eliminar ítem'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
