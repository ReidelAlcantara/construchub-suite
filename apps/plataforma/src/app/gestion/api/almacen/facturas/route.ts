// ===================================================================
// API ROUTE: /api/almacen/facturas
// ===================================================================
// Lista y crea facturas comerciales.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { almacenFacturaRepository } from '@gestion/data/repositories/almacen'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio, requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    if (!sesion.ejercicioId) {
      return NextResponse.json({ error: 'No hay ejercicio activo' }, { status: 400 })
    }
    const facturas = await almacenFacturaRepository.listar(sesion.ejercicioId)
    return NextResponse.json({ facturas })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar facturas'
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
      ofertaId,
      clienteId,
      elaboradoPorId,
      aprobadoPorId,
      obraId,
      objetoObraId,
    } = body as {
      fecha?: string
      observaciones?: string
      ofertaId?: string
      clienteId?: string
      elaboradoPorId?: string
      aprobadoPorId?: string
      obraId?: string
      objetoObraId?: string
    }

    if (!fecha || !ofertaId || !obraId) {
      return NextResponse.json(
        { error: 'Fecha, oferta asociada y obra son obligatorios' },
        { status: 400 },
      )
    }

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    // SEC-02: la oferta y la obra referenciadas deben pertenecer al
    // ejercicio contable activo (evita facturas cruzadas entre años).
    const pertOferta = await validarPertenenciaEjercicio('ofertaComercial', ofertaId, sesion)
    if (!pertOferta.ok) return pertOferta.response
    const pertObra = await validarPertenenciaEjercicio('obra', obraId, sesion)
    if (!pertObra.ok) return pertObra.response

    const nuevo = await almacenFacturaRepository.crear({
      fecha: new Date(fecha),
      observaciones: observaciones ?? null,
      ofertaId,
      clienteId: clienteId || null,
      elaboradoPorId: elaboradoPorId || null,
      aprobadoPorId: aprobadoPorId || null,
      obraId,
      objetoObraId: objetoObraId || null,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })

    return NextResponse.json({ factura: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear factura'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
