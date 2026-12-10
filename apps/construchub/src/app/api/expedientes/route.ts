// ===================================================================
// API ROUTE: /api/expedientes
// ===================================================================

import { NextResponse } from 'next/server'
import { expedienteRepository } from '@/data/repositories/expedientes'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }
    const expedientes = await expedienteRepository.listar(sesion.ejercicioId)
    return NextResponse.json({ expedientes })
  } catch (error) {
    console.error('[API] Error al listar expedientes:', error)
    return NextResponse.json({ error: 'Error al listar expedientes' }, { status: 500 })
  }
}
