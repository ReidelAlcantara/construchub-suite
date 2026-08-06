// ===================================================================
// API ROUTE: /api/objetos/[id]
// ===================================================================
// Operaciones sobre un objeto de obra específico:
// PATCH  -> actualiza los datos del objeto
// DELETE -> elimina el objeto
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import {
  actualizarObjetoObraUseCase,
  eliminarObjetoObraUseCase,
} from '@/infrastructure/container'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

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
    const body = await request.json()
    const { nombre, constructorContratado, numeroContrato } = body as {
      nombre?: string
      constructorContratado?: string
      numeroContrato?: string
    }

    const input: Record<string, unknown> = {}
    if (nombre !== undefined) input.nombre = nombre
    if (constructorContratado !== undefined)
      input.constructorContratado = constructorContratado
    if (numeroContrato !== undefined) input.numeroContrato = numeroContrato

    const actualizado = await actualizarObjetoObraUseCase.ejecutar(id, input, sesion)
    return NextResponse.json({ objeto: actualizado })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar objeto'
    console.error('[API] Error al actualizar objeto:', mensaje)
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
    await eliminarObjetoObraUseCase.ejecutar(id, sesion)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar objeto'
    console.error('[API] Error al eliminar objeto:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
