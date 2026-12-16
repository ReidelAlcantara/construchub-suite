// ===================================================================
// API ROUTE: /api/facturas-servicio/[id]
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { facturaServicioRepository } from '@gestion/data/repositories/facturas-servicio'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  validarPertenenciaHijo,
  validarPertenenciaAdjunto,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'
import type { CategoriaFacturaServicio, EstadoDocumento } from '@suite/modulo-construchub/domain/types'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    // SEC-02: el recurso debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('facturaServicio', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const input: Record<string, unknown> = {}
    if (body.categoria !== undefined) input.categoria = body.categoria as CategoriaFacturaServicio
    if (body.numeroFactura !== undefined) input.numeroFactura = body.numeroFactura
    if (body.fecha !== undefined) input.fecha = new Date(body.fecha)
    if (body.monto !== undefined) input.monto = Number(body.monto)
    if (body.observaciones !== undefined) input.observaciones = body.observaciones
    if (body.servicioId !== undefined) input.servicioId = body.servicioId
    if (body.estado !== undefined) input.estado = body.estado as EstadoDocumento

    const actualizado = await facturaServicioRepository.actualizar(id, input)
    return NextResponse.json({ factura: actualizado })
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
    // SEC-02: el recurso debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('facturaServicio', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    await facturaServicioRepository.eliminar(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
