// ===================================================================
// API ROUTE: /api/cartas-limites/[id]/items
// ===================================================================
// POST -> crea un ítem en una carta
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { cartaLimiteRepository } from '@gestion/data/repositories/cartas-limites'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    const body = await request.json()
    const nuevo = await cartaLimiteRepository.crearItem({
      cartaLimiteId: id,
      codigo: body.codigo,
      descripcion: body.descripcion,
      unidad: body.unidad,
      cantidad: Number(body.cantidad),
      precioUnit: Number(body.precioUnit),
      orden: body.orden,
      observaciones: body.observaciones,
    })
    return NextResponse.json({ item: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al crear ítem'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
