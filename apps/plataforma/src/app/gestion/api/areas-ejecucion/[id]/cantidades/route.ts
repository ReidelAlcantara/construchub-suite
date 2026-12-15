// ===================================================================
// API ROUTE: /api/areas-ejecucion/[id]/cantidades
// ===================================================================
// POST -> crea una cantidad (tipo de trabajo) en un área
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { areaEjecucionRepository } from '@gestion/data/repositories/areas-ejecucion'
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
    const nuevo = await areaEjecucionRepository.crearCantidad({
      areaId: id,
      tipoTrabajo: body.tipoTrabajo,
      unidad: body.unidad,
      cantidad: Number(body.cantidad),
      especialidad: body.especialidad,
      partidaCodigo: body.partidaCodigo,
      precioUnit: body.precioUnit !== undefined ? Number(body.precioUnit) : null,
      observaciones: body.observaciones,
      orden: body.orden,
    })
    return NextResponse.json({ cantidad: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al crear cantidad'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
