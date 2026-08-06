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
    const {
      nombre,
      constructorContratado,
      numeroContrato,
      valorPlanInversiones,
      valorContratoInicial,
      suplemento1,
      suplemento2,
      suplemento3,
      suplemento4,
    } = body as {
      nombre?: string
      constructorContratado?: string
      numeroContrato?: string
      // Valores financieros opcionales (CUP).
      valorPlanInversiones?: number | null
      valorContratoInicial?: number | null
      suplemento1?: number | null
      suplemento2?: number | null
      suplemento3?: number | null
      suplemento4?: number | null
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

    // Recolectar valores financieros que vengan en el body.
    // Los que no estén presentes se dejan como undefined (no se asignan).
    const valoresFinancieros: Record<string, number | null> = {}
    const camposFin = [
      'valorPlanInversiones',
      'valorContratoInicial',
      'suplemento1',
      'suplemento2',
      'suplemento3',
      'suplemento4',
    ] as const
    for (const campo of camposFin) {
      if (body[campo] !== undefined) {
        valoresFinancieros[campo] = body[campo]
      }
    }

    const nuevo = await crearObjetoObraUseCase.ejecutar(
      {
        nombre,
        constructorContratado,
        numeroContrato,
        obraId,
        valoresFinancieros:
          Object.keys(valoresFinancieros).length > 0
            ? valoresFinancieros
            : undefined,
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
