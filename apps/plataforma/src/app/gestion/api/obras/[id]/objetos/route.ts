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
} from '@gestion/infraestructura/container'
import { objetoObraRepository } from '@gestion/data/repositories'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  validarPertenenciaHijo,
  validarPertenenciaAdjunto,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    if (!sesion.ejercicioId) {
      return NextResponse.json(
        { error: 'Sin ejercicio contable activo' },
        { status: 400 },
      )
    }

    const { id: obraId } = await params

    // === Paginación opcional ===
    // Si no se pasa ?page=, se devuelve todo (compatibilidad hacia atrás).
    const { searchParams } = new URL(request.url)
    const pageParam = searchParams.get('page')
    const pageSizeParam = searchParams.get('pageSize')
    const q = searchParams.get('q') ?? ''

    if (pageParam) {
      const result = await objetoObraRepository.listarPaginadoPorObraYEjercicio(
        obraId,
        sesion.ejercicioId,
        {
          page: parseInt(pageParam, 10) || 1,
          pageSize: pageSizeParam ? parseInt(pageSizeParam, 10) : 20,
          busqueda: q || undefined,
        },
      )
      return NextResponse.json({
        objetos: result.items,
        pagination: {
          total: result.total,
          page: result.page,
          pageSize: result.pageSize,
          totalPages: result.totalPages,
        },
      })
    }

    // Modo legacy: devolver todo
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
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const {
      nombre,
      constructorContratado,
      numeroContrato,
      constructorNit,
      entidadInversionistaNombre,
      entidadInversionistaNit,
      valorContratoInicial,
      suplemento1,
      suplemento2,
      suplemento3,
      suplemento4,
    } = body as {
      nombre?: string
      constructorContratado?: string
      numeroContrato?: string
      constructorNit?: string | null
      entidadInversionistaNombre?: string | null
      entidadInversionistaNit?: string | null
      // Valores financieros opcionales (CUP).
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

    // Recolectar valores financieros.
    // El formulario los envía dentro de body.valoresFinancieros.
    const valoresFinancieros: Record<string, number | null> = {}
    const camposFin = [
      'valorContratoInicial',
      'suplemento1',
      'suplemento2',
      'suplemento3',
      'suplemento4',
    ] as const

    // Los valores pueden venir en body.valoresFinancieros (objeto anidado)
    // o directamente en body (por compatibilidad).
    const fuenteValores = body.valoresFinancieros ?? body
    for (const campo of camposFin) {
      if (fuenteValores[campo] !== undefined) {
        const val = fuenteValores[campo]
        // Limpiar separadores de miles si vienen como string formateado
        if (typeof val === 'string') {
          const limpio = val.replace(/[,\s]/g, '')
          const num = parseFloat(limpio)
          valoresFinancieros[campo] = Number.isNaN(num) ? null : num
        } else {
          valoresFinancieros[campo] = val
        }
      }
    }

    const nuevo = await crearObjetoObraUseCase.ejecutar(
      {
        nombre,
        constructorContratado,
        numeroContrato,
        constructorNit: constructorNit?.trim() || null,
        entidadInversionistaNombre: entidadInversionistaNombre?.trim() || null,
        entidadInversionistaNit: entidadInversionistaNit?.trim() || null,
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
