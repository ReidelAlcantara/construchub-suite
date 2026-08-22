// ===================================================================
// API ROUTE: /api/areas-ejecucion
// ===================================================================
// GET  ?objetoObraId=ID -> árbol jerárquico de áreas de un objeto
// POST -> crea un área (raíz o sub-área)
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { areaEjecucionRepository } from '@/data/repositories/areas-ejecucion'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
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
    const nuevo = await areaEjecucionRepository.crearArea({
      objetoObraId: body.objetoObraId,
      padreId: body.padreId ?? null,
      nombre: body.nombre,
      tipo: body.tipo,
      descripcion: body.descripcion,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })
    return NextResponse.json({ area: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al crear área'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
