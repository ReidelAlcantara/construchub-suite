// ===================================================================
// API ROUTE: /api/obras
// ===================================================================
// Gestión de obras. Las obras se aíslan por ejercicio contable
// (año activo en la sesión del usuario).
// GET  -> lista obras del ejercicio activo con stats
// POST -> crea una nueva obra en el ejercicio activo
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import {
  listarObrasUseCase,
  crearObraUseCase,
} from '@/infrastructure/container'
import { obraRepository } from '@/data/repositories'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { crearObraSchema, formatZodErrors } from '@/lib/validation-schemas'
import { apiSuccess, apiError, apiValidationError, apiUnauthorized } from '@/lib/api-response'
import { logger } from '@/lib/logger'

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json(
        { error: 'Debe iniciar sesión' },
        { status: 401 },
      )
    }
    if (!sesion.ejercicioId) {
      return NextResponse.json(
        { error: 'Sin ejercicio contable activo' },
        { status: 400 },
      )
    }

    // === Paginación opcional ===
    // Si no se pasa ?page=, se devuelve todo (compatibilidad hacia atrás).
    // Si se pasa ?page=1&pageSize=20&q=busqueda, se usa paginación server-side.
    const { searchParams } = new URL(request.url)
    const pageParam = searchParams.get('page')
    const pageSizeParam = searchParams.get('pageSize')
    const q = searchParams.get('q') ?? ''

    if (pageParam) {
      // === Modo paginado ===
      const result = await obraRepository.listarPaginado(
        sesion.ejercicioId,
        {
          page: parseInt(pageParam, 10) || 1,
          pageSize: pageSizeParam ? parseInt(pageSizeParam, 10) : 20,
          busqueda: q || undefined,
        },
      )
      return NextResponse.json({
        obras: result.items,
        pagination: {
          total: result.total,
          page: result.page,
          pageSize: result.pageSize,
          totalPages: result.totalPages,
        },
      })
    }

    // === Modo legacy: devolver todo ===
    const obras = await listarObrasUseCase.ejecutar(sesion)
    return NextResponse.json({ obras })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar obras'
    console.error('[API] Error al listar obras:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return apiUnauthorized()
    }

    const body = await request.json()
    const parsed = crearObraSchema.safeParse(body)
    if (!parsed.success) {
      return apiValidationError(formatZodErrors(parsed.error))
    }

    const nueva = await crearObraUseCase.ejecutar(parsed.data, sesion)
    return apiSuccess({ obra: nueva }, 201)
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear obra'
    logger.exception('[API] Error al crear obra', error)
    return apiError(mensaje, 400)
  }
}
