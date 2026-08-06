// ===================================================================
// API ROUTE: /api/obras/[id]/objetos
// ===================================================================
// Lista y crea objetos de obra para una obra específica.
// Los objetos se aíslan por ejercicio contable (año activo).
//
// GET  -> lista los objetos de la obra en el ejercicio activo
// POST -> crea un nuevo objeto en el ejercicio activo
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import {
  listarObjetosObraUseCase,
  crearObjetoObraUseCase,
} from '@/infrastructure/container'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id: obraId } = await params
    const objetos = await listarObjetosObraUseCase.ejecutar(obraId, sesion)
    return NextResponse.json({ objetos })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar objetos'
    console.error('[API] Error al listar objetos:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id: obraId } = await params
    const body = await request.json()
    const { nombre, constructorContratado, numeroContrato } = body as {
      nombre?: string
      constructorContratado?: string
      numeroContrato?: string
    }

    if (!nombre || !constructorContratado || !numeroContrato) {
      return NextResponse.json(
        {
          error:
            'Todos los campos son obligatorios: nombre, constructorContratado, numeroContrato',
        },
        { status: 400 },
      )
    }

    const nuevo = await crearObjetoObraUseCase.ejecutar(
      {
        nombre,
        constructorContratado,
        numeroContrato,
        obraId,
      },
      sesion,
    )

    return NextResponse.json({ objeto: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear objeto'
    console.error('[API] Error al crear objeto:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
