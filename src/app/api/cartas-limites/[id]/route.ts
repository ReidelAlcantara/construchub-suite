// ===================================================================
// API ROUTE: /api/cartas-limites/[id]
// ===================================================================
// GET    -> obtiene una carta con sus ítems
// PATCH  -> actualiza datos de la carta
// DELETE -> elimina carta + ítems en cascada
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { cartaLimiteRepository } from '@/data/repositories/cartas-limites'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    const carta = await cartaLimiteRepository.obtenerPorId(id)
    if (!carta) return NextResponse.json({ error: 'No encontrada' }, { status: 404 })
    return NextResponse.json({ carta })
  } catch (error) {
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    const body = await request.json()
    const input: Record<string, unknown> = { ...body }
    if (body.fechaEmision !== undefined) {
      input.fechaEmision = body.fechaEmision ? new Date(body.fechaEmision) : null
    }
    const actualizado = await cartaLimiteRepository.actualizar(id, input)
    return NextResponse.json({ carta: actualizado })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al actualizar'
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
    await cartaLimiteRepository.eliminar(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al eliminar'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
