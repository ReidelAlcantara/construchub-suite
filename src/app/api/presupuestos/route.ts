// ===================================================================
// API ROUTE: /api/presupuestos
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { presupuestoRepository } from '@/data/repositories/presupuestos'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { requerirEjercicioAbierto } from '@/infrastructure/auth/authorization'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    const items = await presupuestoRepository.listar(sesion.ejercicioId)
    return NextResponse.json({ presupuestos: items })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar presupuestos'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const nuevo = await presupuestoRepository.crear({
      ...body,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })
    return NextResponse.json({ presupuesto: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear presupuesto'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
