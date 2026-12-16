// ===================================================================
// API ROUTE: /api/presupuestos/[id]
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { presupuestoRepository } from '@gestion/data/repositories/presupuestos'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  requerirEjercicioAbierto,
  validarPertenenciaEjercicio,
} from '@gestion/infraestructura/auth/authorization'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    // SEC-02: el recurso debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('presupuestoObra', id, sesion)
    if (!check.ok) return check.response
    const item = await presupuestoRepository.obtenerPorId(id)
    if (!item) return NextResponse.json({ error: 'No encontrado' }, { status: 404 })
    return NextResponse.json({ presupuesto: item })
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
    // SEC-02: el recurso debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('presupuestoObra', id, sesion)
    if (!check.ok) return check.response
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    // === SEC-04: whitelist explícita de campos (antes el body llegaba
    // crudo a db.update: ejercicioId, usuarioId u otros campos de BD
    // podían inyectarse) ===
    const input: Record<string, unknown> = {}
    if (body.observaciones !== undefined) input.observaciones = body.observaciones
    if (body.objetoObraId !== undefined) input.objetoObraId = body.objetoObraId
    if (body.constructorId !== undefined) input.constructorId = body.constructorId
    if (body.numeroContrato !== undefined) input.numeroContrato = body.numeroContrato
    if (body.valorContratoInicial !== undefined) input.valorContratoInicial = body.valorContratoInicial
    if (body.suplemento1 !== undefined) input.suplemento1 = body.suplemento1
    if (body.suplemento2 !== undefined) input.suplemento2 = body.suplemento2
    if (body.suplemento3 !== undefined) input.suplemento3 = body.suplemento3
    if (body.suplemento4 !== undefined) input.suplemento4 = body.suplemento4
    if (body.elaboradoPorId !== undefined) input.elaboradoPorId = body.elaboradoPorId
    if (body.aprobadoPorId !== undefined) input.aprobadoPorId = body.aprobadoPorId
    if (body.estado !== undefined) input.estado = body.estado
    const actualizado = await presupuestoRepository.actualizar(id, input)
    return NextResponse.json({ presupuesto: actualizado })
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
    // SEC-02: el recurso debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('presupuestoObra', id, sesion)
    if (!check.ok) return check.response
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    await presupuestoRepository.eliminar(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
