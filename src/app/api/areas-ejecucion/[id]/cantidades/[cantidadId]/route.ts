// ===================================================================
// API ROUTE: /api/areas-ejecucion/[id]/cantidades/[cantidadId]
// ===================================================================
// PATCH  -> actualiza una cantidad
// DELETE -> elimina una cantidad
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { areaEjecucionRepository } from '@/data/repositories/areas-ejecucion'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; cantidadId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { cantidadId } = await params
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
    await areaEjecucionRepository.eliminarCantidad(cantidadId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al eliminar cantidad'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
