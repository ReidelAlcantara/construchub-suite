// ===================================================================
// API ROUTE: /api/obras/[id]
// ===================================================================
// Operaciones sobre una obra específica:
// PATCH  -> actualiza los datos de la obra
// DELETE -> elimina la obra (cascadea a sus objetos)
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import {
  actualizarObraUseCase,
  eliminarObraUseCase,
} from '@gestion/infraestructura/container'
import { obraRepository } from '@gestion/data/repositories'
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
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const { nombre, instalacionHotelera, cadenaHotelera, habitacionesTotales } =
      body as {
        nombre?: string
        instalacionHotelera?: string
        cadenaHotelera?: string
        habitacionesTotales?: number
      }

    const input: Record<string, unknown> = {}
    if (nombre !== undefined) input.nombre = nombre
    if (instalacionHotelera !== undefined) input.instalacionHotelera = instalacionHotelera
    if (cadenaHotelera !== undefined) input.cadenaHotelera = cadenaHotelera
    if (habitacionesTotales !== undefined)
      input.habitacionesTotales = Number(habitacionesTotales)

    const actualizada = await actualizarObraUseCase.ejecutar(id, input, sesion)

    // v1.39.0: sello de "última edición" — quién acaba de modificar la obra.
    await obraRepository.registrarUltimaEdicion(id, sesion.usuarioId)

    return NextResponse.json({ obra: actualizada })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar obra'
    console.error('[API] Error al actualizar obra:', mensaje)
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
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    await eliminarObraUseCase.ejecutar(id, sesion)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar obra'
    console.error('[API] Error al eliminar obra:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
