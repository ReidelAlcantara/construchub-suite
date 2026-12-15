// ===================================================================
// API ROUTE: /api/almacen/vales-disponibles
// ===================================================================
// Lista los vales disponibles para asociar a una nueva oferta.
// (No asociados aún y no anulados).
// ===================================================================

import { NextResponse } from 'next/server'
import { almacenValeRepository } from '@gestion/data/repositories/almacen'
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
    const vales = await almacenValeRepository.listarDisponibles(sesion.ejercicioId)
    return NextResponse.json({ vales })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar vales disponibles'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
