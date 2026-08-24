// ===================================================================
// API ROUTE: /api/areas-ejecucion
// ===================================================================
// GET  ?objetoObraId=ID -> árbol jerárquico de áreas de un objeto
// POST -> crea un área (raíz o sub-área) con validación Zod
// ===================================================================
// NOTA: Devolvemos { areas: [...] } / { area: ... } directo (sin
// envolver en apiSuccess) porque los viewmodels esperan data.areas.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { areaEjecucionRepository } from '@/data/repositories/areas-ejecucion'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { crearAreaSchema, formatZodErrors } from '@/lib/validation-schemas'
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
    const arbol = await areaEjecucionRepository.listarPorObjeto(objetoObraId)
    return NextResponse.json({ areas: arbol })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al listar áreas'
    logger.exception('[API] Error al listar áreas', error)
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
    const parsed = crearAreaSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Error de validación', details: formatZodErrors(parsed.error) },
        { status: 400 },
      )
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
    return NextResponse.json({ area: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al crear área'
    logger.exception('[API] Error al crear área', error)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
