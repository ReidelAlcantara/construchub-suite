// ===================================================================
// API ROUTE: /api/cartas-limites
// ===================================================================
// GET  ?objetoObraId=ID -> lista cartas límite de un objeto
// POST -> crea una carta límite nueva
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { cartaLimiteRepository } from '@/data/repositories/cartas-limites'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }
    const { searchParams } = new URL(request.url)
    const objetoObraId = searchParams.get('objetoObraId')
    if (!objetoObraId) {
      return NextResponse.json(
        { error: 'Falta objetoObraId' },
        { status: 400 },
      )
    }
    const items = await cartaLimiteRepository.listarPorObjeto(objetoObraId)
    return NextResponse.json({ cartas: items })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al listar cartas límite'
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
    const nuevo = await cartaLimiteRepository.crear({
      objetoObraId: body.objetoObraId,
      especialidad: body.especialidad,
      codigo: body.codigo,
      titulo: body.titulo,
      normaReferencia: body.normaReferencia,
      moneda: body.moneda,
      fechaEmision: body.fechaEmision ? new Date(body.fechaEmision) : null,
      elaboradoPor: body.elaboradoPor,
      aprobadoPor: body.aprobadoPor,
      estado: body.estado,
      observaciones: body.observaciones,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })
    return NextResponse.json({ carta: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al crear carta límite'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
