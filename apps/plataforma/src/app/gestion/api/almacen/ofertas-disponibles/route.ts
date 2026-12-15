// ===================================================================
// API ROUTE: /api/almacen/ofertas-disponibles
// ===================================================================
// Lista las ofertas disponibles para asociar a una nueva factura.
// ===================================================================

import { NextResponse } from 'next/server'
import { almacenOfertaRepository } from '@gestion/data/repositories/almacen'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    if (!sesion.ejercicioId) {
      return NextResponse.json({ error: 'No hay ejercicio activo' }, { status: 400 })
    }
    const ofertas = await almacenOfertaRepository.listarDisponibles(sesion.ejercicioId)
    return NextResponse.json({ ofertas })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar ofertas disponibles'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
