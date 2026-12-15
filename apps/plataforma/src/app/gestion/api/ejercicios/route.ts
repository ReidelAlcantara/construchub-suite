// ===================================================================
// API ROUTE: /api/ejercicios
// ===================================================================
// Gestión de ejercicios contables (aislamiento de datos por año).
// GET   -> lista todos los ejercicios
// POST  -> crea un nuevo ejercicio (solo Dueño o Administrador)
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import {
  listarEjerciciosUseCase,
  crearEjercicioUseCase,
} from '@gestion/infraestructura/container'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const ejercicios = await listarEjerciciosUseCase.ejecutar()
    return NextResponse.json({ ejercicios })
  } catch (error) {
    console.error('[API] Error al listar ejercicios:', error)
    return NextResponse.json(
      { error: 'Error al listar ejercicios contables' },
      { status: 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const body = await request.json()
    const { anio, nombre } = body as { anio?: number; nombre?: string }

    if (!anio || typeof anio !== 'number') {
      return NextResponse.json(
        { error: 'Debe proporcionar un año válido' },
        { status: 400 },
      )
    }

    const nuevo = await crearEjercicioUseCase.ejecutar({ anio, nombre }, sesion)
    return NextResponse.json({ ejercicio: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear ejercicio'
    console.error('[API] Error al crear ejercicio:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
