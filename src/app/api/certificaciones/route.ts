// ===================================================================
// API ROUTE: /api/certificaciones
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { certificacionRepository } from '@/data/repositories/presupuestos'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    const items = await certificacionRepository.listar(sesion.ejercicioId)
    return NextResponse.json({ certificaciones: items })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar certificaciones'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    const body = await request.json()
    const { fecha, ...rest } = body
    const nuevo = await certificacionRepository.crear({
      ...rest,
      fecha: new Date(fecha),
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })
    return NextResponse.json({ certificacion: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear certificación'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
