// ===================================================================
// API ROUTE: /api/cartas-limites
// ===================================================================
// GET  ?objetoObraId=ID -> lista cartas límite de un objeto
// POST -> crea una carta límite nueva (con validación Zod)
// ===================================================================
// NOTA: Devolvemos { cartas: [...] } / { carta: ... } directo (sin
// envolver en apiSuccess) porque los viewmodels esperan data.cartas
// directamente. La convención apiSuccess se reserva para nuevos
// endpoints que no rompan viewmodels existentes.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { cartaLimiteRepository } from '@/data/repositories/cartas-limites'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { crearCartaLimiteSchema, formatZodErrors } from '@/lib/validation-schemas'
import { logger } from '@/lib/logger'

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }
    const { searchParams } = new URL(request.url)
    const objetoObraId = searchParams.get('objetoObraId')
    if (!objetoObraId) {
      return NextResponse.json({ error: 'Falta objetoObraId' }, { status: 400 })
    }
    const items = await cartaLimiteRepository.listarPorObjeto(objetoObraId)
    return NextResponse.json({ cartas: items })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al listar cartas límite'
    logger.exception('[API] Error al listar cartas límite', error)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json(
        { error: 'Sin sesión o ejercicio activo' },
        { status: 400 },
      )
    }

    const body = await request.json()
    const parsed = crearCartaLimiteSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Error de validación', details: formatZodErrors(parsed.error) },
        { status: 400 },
      )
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
    return NextResponse.json({ carta: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al crear carta límite'
    logger.exception('[API] Error al crear carta límite', error)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
