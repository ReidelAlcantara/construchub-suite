// ===================================================================
// API ROUTE: /api/cartas-limites/[id]/items/[itemId]
// ===================================================================
// PATCH  -> actualiza un ítem
// DELETE -> elimina un ítem
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { cartaLimiteRepository } from '@/data/repositories/cartas-limites'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { itemId } = await params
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
    await cartaLimiteRepository.eliminarItem(itemId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al eliminar ítem'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
