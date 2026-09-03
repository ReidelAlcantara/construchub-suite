// ===================================================================
// API ROUTE: /api/certificaciones/[id]
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { certificacionRepository } from '@/data/repositories/presupuestos'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { requerirEjercicioAbierto } from '@/infrastructure/auth/authorization'

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

function calcularMes(fecha: Date): string {
  return `${MESES[fecha.getUTCMonth()]} ${fecha.getUTCFullYear()}`
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    const item = await certificacionRepository.obtenerPorId(id)
    if (!item) return NextResponse.json({ error: 'No encontrada' }, { status: 404 })
    // === SEGURIDAD: el factor y valorCalculado solo los ve el DUEÑO ===
    if (sesion.rol !== 'DUEÑO') {
      return NextResponse.json({
        certificacion: { ...item, factor: null, valorCalculado: null },
      })
    }
    return NextResponse.json({ certificacion: item })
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
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const { fecha, mes, ...rest } = body
    const input: Record<string, unknown> = { ...rest }
    if (fecha !== undefined) {
      const fechaObj = new Date(fecha)
      input.fecha = fechaObj
      // Recalcular el mes a partir de la fecha (ignorar el 'mes' que
      // manda el cliente para evitar formatos incorrectos como "Julio 5").
      input.mes = calcularMes(fechaObj)
    }
    const actualizado = await certificacionRepository.actualizar(id, input)
    return NextResponse.json({ certificacion: actualizado })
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
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    await certificacionRepository.eliminar(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
