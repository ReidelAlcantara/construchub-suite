// ===================================================================
// API ROUTE: /api/cartas-limites
// ===================================================================
// GET  ?objetoObraId=ID -> lista cartas límite de un objeto
// POST -> crea una carta límite nueva (con validación Zod)
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { cartaLimiteRepository } from '@/data/repositories/cartas-limites'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { crearCartaLimiteSchema, formatZodErrors } from '@/lib/validation-schemas'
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
    if (!sesion) {
      return apiUnauthorized()
    }
    const { searchParams } = new URL(request.url)
    const objetoObraId = searchParams.get('objetoObraId')
    if (!objetoObraId) {
      return apiError('Falta objetoObraId', 400)
    }
    const items = await cartaLimiteRepository.listarPorObjeto(objetoObraId)
    return apiSuccess({ cartas: items })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al listar cartas límite'
    logger.exception('[API] Error al listar cartas límite', error)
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
    const parsed = crearCartaLimiteSchema.safeParse(body)
    if (!parsed.success) {
      return apiValidationError(formatZodErrors(parsed.error))
    }
    const data = parsed.data

    const nuevo = await cartaLimiteRepository.crear({
      objetoObraId: data.objetoObraId,
      especialidad: data.especialidad,
      codigo: data.codigo,
      titulo: data.titulo,
      normaReferencia: data.normaReferencia,
      moneda: data.moneda,
      fechaEmision: data.fechaEmision ? new Date(data.fechaEmision) : null,
      elaboradoPor: data.elaboradoPor ?? null,
      aprobadoPor: data.aprobadoPor ?? null,
      estado: data.estado,
      observaciones: data.observaciones ?? null,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })
    return apiSuccess({ carta: nuevo }, 201)
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al crear carta límite'
    logger.exception('[API] Error al crear carta límite', error)
    return apiError(mensaje, 400)
  }
}
