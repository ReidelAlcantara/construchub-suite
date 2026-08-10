// ===================================================================
// API ROUTE: /api/certificaciones/[id]
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { certificacionRepository } from '@/data/repositories/presupuestos'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    const item = await certificacionRepository.obtenerPorId(id)
    if (!item) return NextResponse.json({ error: 'No encontrada' }, { status: 404 })
    return NextResponse.json({ certificacion: item })
  } catch (error) {
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    const body = await request.json()
    const { fecha, ...rest } = body
    const input = { ...rest }
    if (fecha !== undefined) input.fecha = new Date(fecha)
    const actualizado = await certificacionRepository.actualizar(id, input)
    return NextResponse.json({ certificacion: actualizado })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    await certificacionRepository.eliminar(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
