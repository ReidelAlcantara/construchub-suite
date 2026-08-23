// ===================================================================
// API ROUTE: /api/areas-ejecucion
// ===================================================================
// GET  ?objetoObraId=ID -> árbol jerárquico de áreas de un objeto
// POST -> crea un área (raíz o sub-área) con validación Zod
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { areaEjecucionRepository } from '@/data/repositories/areas-ejecucion'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { crearAreaSchema, formatZodErrors } from '@/lib/validation-schemas'
import {
  apiSuccess,
  apiError,
  apiValidationError,
  apiUnauthorized,
} from '@/lib/api-response'
import { logger } from '@/lib/logger'

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return apiUnauthorized()
    const { searchParams } = new URL(request.url)
    const objetoObraId = searchParams.get('objetoObraId')
    if (!objetoObraId) {
      return apiError('Falta objetoObraId', 400)
    }
    const arbol = await areaEjecucionRepository.listarPorObjeto(objetoObraId)
    return apiSuccess({ areas: arbol })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al listar áreas'
    logger.exception('[API] Error al listar áreas', error)
    return apiError(mensaje, 500)
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return apiError('Sin sesión o ejercicio activo', 400)
    }

    const body = await request.json()
    const parsed = crearAreaSchema.safeParse(body)
    if (!parsed.success) {
      return apiValidationError(formatZodErrors(parsed.error))
    }
    const data = parsed.data

    const nuevo = await areaEjecucionRepository.crearArea({
      objetoObraId: data.objetoObraId,
      padreId: data.padreId ?? null,
      nombre: data.nombre,
      tipo: data.tipo,
      descripcion: data.descripcion,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })
    return apiSuccess({ area: nuevo }, 201)
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al crear área'
    logger.exception('[API] Error al crear área', error)
    return apiError(mensaje, 400)
  }
}
