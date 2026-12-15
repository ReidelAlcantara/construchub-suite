// ===================================================================
// API ROUTE: /api/obras/[id]/habitaciones-fuera-orden/[habId]
// ===================================================================
// v1.42.0 — Edición, recupero y borrado de una habitación fuera de
// orden. Función "fácil de editar y actualizar":
//
// PATCH   -> edición de campos:
//            { habitacion?, cantidad?, motivo?, responsable?,
//              fechaFueraOrden?, recuperar?: true, reabrir?: true }
// DELETE  -> soft-delete (auditoría).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import {
  habitacionFueraOrdenRepository,
} from '@gestion/data/repositories/habitaciones-fuera-orden'
import { obraRepository } from '@gestion/data/repositories'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import type { ResponsabilidadHabitacion } from '@suite/modulo-construchub/domain/types'

const RESPONSABLES_VALIDOS: ResponsabilidadHabitacion[] = [
  'CADENA_HOTELERA',
  'ENTIDAD_INVERSIONISTA',
]

/** La habitación pertenece a la obra y ninguna está soft-deleted. */
async function habitacionPerteneceAHabObra(
  habId: string,
  obraId: string,
): Promise<boolean> {
  const item = await db.habitacionFueraOrden.findFirst({
    where: { id: habId, obraId, deletedAt: null },
    select: { id: true },
  })
  return !!item
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; habId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id: obraId, habId } = await params
    if (!(await habitacionPerteneceAHabObra(habId, obraId))) {
      return NextResponse.json(
        { error: 'Habitación no encontrada en esta obra' },
        { status: 404 },
      )
    }

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const body = await request.json()
    const {
      habitacion,
      cantidad,
      motivo,
      responsable,
      fechaFueraOrden,
      recuperar,
      reabrir,
    } = body as {
      habitacion?: string
      cantidad?: number
      motivo?: string
      responsable?: ResponsabilidadHabitacion
      fechaFueraOrden?: string
      recuperar?: boolean
      reabrir?: boolean
    }

    // === Acciones rápidas: recuperar / reabrir ===
    if (recuperar === true) {
      const actualizada = await habitacionFueraOrdenRepository.marcarRecuperada(habId)
      await obraRepository.registrarUltimaEdicion(obraId, sesion.usuarioId)
      return NextResponse.json({ habitacion: actualizada })
    }
    if (reabrir === true) {
      const actualizada = await habitacionFueraOrdenRepository.reabrir(habId)
      await obraRepository.registrarUltimaEdicion(obraId, sesion.usuarioId)
      return NextResponse.json({ habitacion: actualizada })
    }

    // === Edición de campos ===
    const input: Record<string, unknown> = {}
    if (habitacion !== undefined) {
      if (habitacion.trim().length < 1) {
        return NextResponse.json(
          { error: 'La identificación de la habitación no puede quedar vacía' },
          { status: 400 },
        )
      }
      input.habitacion = habitacion.trim()
    }
    if (cantidad !== undefined) {
      const cantidadNum = Number(cantidad)
      if (!Number.isInteger(cantidadNum) || cantidadNum < 1 || cantidadNum > 999) {
        return NextResponse.json(
          { error: 'La cantidad debe ser un entero entre 1 y 999' },
          { status: 400 },
        )
      }
      input.cantidad = cantidadNum
    }
    if (motivo !== undefined) {
      if (motivo.trim().length < 3) {
        return NextResponse.json(
          { error: 'El motivo debe tener al menos 3 caracteres' },
          { status: 400 },
        )
      }
      input.motivo = motivo.trim()
    }
    if (responsable !== undefined) {
      if (!RESPONSABLES_VALIDOS.includes(responsable)) {
        return NextResponse.json(
          { error: 'Responsabilidad inválida' },
          { status: 400 },
        )
      }
      input.responsable = responsable
    }
    if (fechaFueraOrden !== undefined) {
      const d = new Date(fechaFueraOrden)
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json(
          { error: 'Fecha fuera de orden inválida' },
          { status: 400 },
        )
      }
      input.fechaFueraOrden = d
    }

    if (Object.keys(input).length === 0) {
      return NextResponse.json(
        { error: 'Nada que actualizar' },
        { status: 400 },
      )
    }

    const actualizada = await habitacionFueraOrdenRepository.actualizar(
      habId,
      input as Parameters<typeof habitacionFueraOrdenRepository.actualizar>[1],
    )
    await obraRepository.registrarUltimaEdicion(obraId, sesion.usuarioId)

    return NextResponse.json({ habitacion: actualizada })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al actualizar habitación'
    console.error('[API] Error al actualizar habitación:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; habId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id: obraId, habId } = await params
    if (!(await habitacionPerteneceAHabObra(habId, obraId))) {
      return NextResponse.json(
        { error: 'Habitación no encontrada en esta obra' },
        { status: 404 },
      )
    }

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    await habitacionFueraOrdenRepository.eliminar(habId)
    await obraRepository.registrarUltimaEdicion(obraId, sesion.usuarioId)

    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al eliminar habitación'
    console.error('[API] Error al eliminar habitación:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
