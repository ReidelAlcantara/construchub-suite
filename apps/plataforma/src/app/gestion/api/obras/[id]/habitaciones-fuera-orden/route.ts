// ===================================================================
// API ROUTE: /api/obras/[id]/habitaciones-fuera-orden
// ===================================================================
// v1.42.0 — Registro de habitaciones FUERA DE ORDEN a nivel de obra.
//
// GET  -> lista los registros de la obra (activos + recuperados)
// POST -> registra una habitación (o grupo) fuera de orden:
//         { habitacion, cantidad?, motivo, responsable,
//           fechaFueraOrden? }
//
// La obra es global (v1.42.0): basta con que exista y no esté
// soft-deleted. Las escrituras exigen sesión + ejercicio abierto
// (SEC-03) y estampan el sello de "última edición" de la obra.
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

/** La obra existe y no está soft-deleted. */
async function obraViva(obraId: string): Promise<boolean> {
  const obra = await db.obra.findFirst({
    where: { id: obraId, deletedAt: null },
    select: { id: true },
  })
  return !!obra
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id: obraId } = await params
    if (!(await obraViva(obraId))) {
      return NextResponse.json({ error: 'Obra no encontrada' }, { status: 404 })
    }

    const habitaciones = await habitacionFueraOrdenRepository.listarPorObra(obraId)
    return NextResponse.json({ habitaciones })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al listar habitaciones'
    console.error('[API] Error al listar habitaciones fuera de orden:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id: obraId } = await params
    if (!(await obraViva(obraId))) {
      return NextResponse.json({ error: 'Obra no encontrada' }, { status: 404 })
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
    } = body as {
      habitacion?: string
      cantidad?: number
      motivo?: string
      responsable?: ResponsabilidadHabitacion
      fechaFueraOrden?: string
    }

    // Validaciones.
    if (!habitacion || habitacion.trim().length < 1) {
      return NextResponse.json(
        { error: 'Identifique la habitación (ej. 204, 204-A, Bloque 300)' },
        { status: 400 },
      )
    }
    const cantidadNum = cantidad === undefined ? 1 : Number(cantidad)
    if (!Number.isInteger(cantidadNum) || cantidadNum < 1 || cantidadNum > 999) {
      return NextResponse.json(
        { error: 'La cantidad debe ser un entero entre 1 y 999' },
        { status: 400 },
      )
    }
    if (!motivo || motivo.trim().length < 3) {
      return NextResponse.json(
        { error: 'Describa brevemente por qué está fuera de orden (mínimo 3 caracteres)' },
        { status: 400 },
      )
    }
    if (!responsable || !RESPONSABLES_VALIDOS.includes(responsable)) {
      return NextResponse.json(
        { error: 'Indique la responsabilidad: cadena hotelera o entidad inversionista' },
        { status: 400 },
      )
    }
    let fecha: Date | undefined
    if (fechaFueraOrden) {
      const d = new Date(fechaFueraOrden)
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json(
          { error: 'Fecha fuera de orden inválida' },
          { status: 400 },
        )
      }
      fecha = d
    }

    const habitacionNueva = await habitacionFueraOrdenRepository.crear({
      obraId,
      habitacion: habitacion.trim(),
      cantidad: cantidadNum,
      motivo: motivo.trim(),
      responsable,
      fechaFueraOrden: fecha,
      usuarioId: sesion.usuarioId,
    })

    // v1.39.0: registrar la habitación también "toca" la obra.
    await obraRepository.registrarUltimaEdicion(obraId, sesion.usuarioId)

    return NextResponse.json({ habitacion: habitacionNueva }, { status: 201 })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al registrar habitación'
    console.error('[API] Error al registrar habitación fuera de orden:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
