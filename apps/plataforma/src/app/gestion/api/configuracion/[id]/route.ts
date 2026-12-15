// ===================================================================
// API ROUTE: /api/configuracion/[id]
// ===================================================================
// Operaciones sobre un item de configuración específico:
// PATCH  -> actualiza nombre, descripción o estado activo
// DELETE -> elimina el item
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import {
  actualizarConfiguracionUseCase,
  eliminarConfiguracionUseCase,
} from '@gestion/infraestructura/container'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  validarPertenenciaHijo,
  validarPertenenciaAdjunto,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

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
    const pertenencia = await validarPertenenciaEjercicio('configuracionItem', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const { nombre, nit, factor, descripcion, activo } = body as {
      nombre?: string
      nit?: string | null
      factor?: number | null
      descripcion?: string
      activo?: boolean
    }

    const input: Record<string, unknown> = {}
    if (nombre !== undefined) input.nombre = nombre
    if (nit !== undefined) input.nit = nit
    if (factor !== undefined) input.factor = factor
    if (descripcion !== undefined) input.descripcion = descripcion
    if (activo !== undefined) input.activo = activo

    const actualizado = await actualizarConfiguracionUseCase.ejecutar(id, input)
    return NextResponse.json({ item: actualizado })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar item'
    console.error('[API] Error al actualizar item de configuración:', mensaje)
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
    const pertenencia = await validarPertenenciaEjercicio('configuracionItem', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    await eliminarConfiguracionUseCase.ejecutar(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar item'
    console.error('[API] Error al eliminar item de configuración:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
