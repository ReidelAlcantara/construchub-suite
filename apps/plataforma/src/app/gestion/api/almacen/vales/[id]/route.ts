// ===================================================================
// API ROUTE: /api/almacen/vales/[id]
// ===================================================================
// Operaciones sobre un vale específico.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { almacenValeRepository } from '@gestion/data/repositories/almacen'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  requerirEjercicioAbierto,
  validarPertenenciaEjercicio,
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
    // SEC-02: el recurso debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('valeSalida', id, sesion)
    if (!check.ok) return check.response
    const vale = await almacenValeRepository.obtenerPorId(id)
    if (!vale) {
      return NextResponse.json({ error: 'Vale no encontrado' }, { status: 404 })
    }
    return NextResponse.json({ vale })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al obtener vale'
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
    // SEC-02: el recurso debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('valeSalida', id, sesion)
    if (!check.ok) return check.response
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const input: Record<string, unknown> = {}
    if (body.fecha !== undefined) input.fecha = new Date(body.fecha)
    if (body.observaciones !== undefined) input.observaciones = body.observaciones
    if (body.clienteId !== undefined) input.clienteId = body.clienteId
    if (body.entregadoAId !== undefined) input.entregadoAId = body.entregadoAId
    if (body.solicitadoPorId !== undefined) input.solicitadoPorId = body.solicitadoPorId
    if (body.elaboradoPorId !== undefined) input.elaboradoPorId = body.elaboradoPorId
    if (body.aprobadoPorId !== undefined) input.aprobadoPorId = body.aprobadoPorId
    if (body.objetoObraId !== undefined) input.objetoObraId = body.objetoObraId
    if (body.estado !== undefined) input.estado = body.estado as EstadoDocumento

    const actualizado = await almacenValeRepository.actualizar(id, input)
    // v1.41.0: sello «Última edición» — quien modifica el vale
    // (edición de datos, cambio de estado) queda estampado.
    await almacenValeRepository.registrarUltimaEdicion(id, sesion.usuarioId)
    return NextResponse.json({ vale: actualizado })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar vale'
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
    // SEC-02: el recurso debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('valeSalida', id, sesion)
    if (!check.ok) return check.response
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    // BUG-02: eliminar RESTAURANDO el inventario descontado.
    await almacenValeRepository.eliminarYRestaurar(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar vale'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
