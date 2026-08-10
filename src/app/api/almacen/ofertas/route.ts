// ===================================================================
// API ROUTE: /api/almacen/ofertas
// ===================================================================
// Lista y crea ofertas comerciales.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { almacenOfertaRepository } from '@/data/repositories/almacen'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    if (!sesion.ejercicioId) {
      return NextResponse.json({ error: 'No hay ejercicio activo' }, { status: 400 })
    }
    const ofertas = await almacenOfertaRepository.listar(sesion.ejercicioId)
    return NextResponse.json({ ofertas })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar ofertas'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    if (!sesion.ejercicioId) {
      return NextResponse.json({ error: 'No hay ejercicio activo' }, { status: 400 })
    }

    const body = await request.json()
    const {
      fecha,
      observaciones,
      valeId,
      clienteId,
      elaboradoPorId,
      aprobadoPorId,
      obraId,
      objetoObraId,
    } = body as {
      fecha?: string
      observaciones?: string
      valeId?: string
      clienteId?: string
      elaboradoPorId?: string
      aprobadoPorId?: string
      obraId?: string
      objetoObraId?: string
    }

    if (!fecha || !valeId || !obraId) {
      return NextResponse.json(
        { error: 'Fecha, vale asociado y obra son obligatorios' },
        { status: 400 },
      )
    }

    const nuevo = await almacenOfertaRepository.crear({
      fecha: new Date(fecha),
      observaciones: observaciones ?? null,
      valeId,
      clienteId: clienteId || null,
      elaboradoPorId: elaboradoPorId || null,
      aprobadoPorId: aprobadoPorId || null,
      obraId,
      objetoObraId: objetoObraId || null,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })

    return NextResponse.json({ oferta: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear oferta'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
