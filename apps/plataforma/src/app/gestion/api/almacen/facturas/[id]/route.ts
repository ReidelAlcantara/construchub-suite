// ===================================================================
// API ROUTE: /api/almacen/facturas/[id]
// ===================================================================
// Operaciones sobre una factura comercial específica.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { almacenFacturaRepository } from '@gestion/data/repositories/almacen'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  validarPertenenciaHijo,
  validarPertenenciaAdjunto,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'
import type { EstadoDocumento } from '@suite/modulo-construchub/domain/types'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    const { id } = await params
    const factura = await almacenFacturaRepository.obtenerPorId(id)
    if (!factura) {
      return NextResponse.json({ error: 'Factura no encontrada' }, { status: 404 })
    }
    return NextResponse.json({ factura })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al obtener factura'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    const { id } = await params
    // SEC-02: el recurso debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('facturaComercial', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const input: Record<string, unknown> = {}
    if (body.fecha !== undefined) input.fecha = new Date(body.fecha)
    if (body.observaciones !== undefined) input.observaciones = body.observaciones
    if (body.clienteId !== undefined) input.clienteId = body.clienteId
    if (body.elaboradoPorId !== undefined) input.elaboradoPorId = body.elaboradoPorId
    if (body.aprobadoPorId !== undefined) input.aprobadoPorId = body.aprobadoPorId
    if (body.objetoObraId !== undefined) input.objetoObraId = body.objetoObraId
    if (body.estado !== undefined) input.estado = body.estado as EstadoDocumento

    const actualizado = await almacenFacturaRepository.actualizar(id, input)
    return NextResponse.json({ factura: actualizado })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar factura'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }
    const { id } = await params
    // SEC-02: el recurso debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('facturaComercial', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    await almacenFacturaRepository.eliminar(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar factura'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
