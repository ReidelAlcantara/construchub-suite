// ===================================================================
// API ROUTE: /api/certificaciones/[id]
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { certificacionRepository } from '@gestion/data/repositories/presupuestos'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  requerirEjercicioAbierto,
  validarPertenenciaEjercicio,
} from '@gestion/infraestructura/auth/authorization'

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
    // SEC-02: el recurso debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('certificacionObra', id, sesion)
    if (!check.ok) return check.response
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
    // SEC-02: el recurso debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('certificacionObra', id, sesion)
    if (!check.ok) return check.response
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    // === SEC-04: whitelist explícita de campos (antes se propagaba
    // ...rest crudo a db.update: estado, pagada, ejercicioId, usuarioId
    // o fechas de pago podían inyectarse) ===
    const input: Record<string, unknown> = {}
    if (body.observaciones !== undefined) input.observaciones = body.observaciones
    if (body.objetoObraId !== undefined) input.objetoObraId = body.objetoObraId
    if (body.presupuestoId !== undefined) input.presupuestoId = body.presupuestoId
    if (body.constructorId !== undefined) input.constructorId = body.constructorId
    if (body.numeroContrato !== undefined) input.numeroContrato = body.numeroContrato
    if (body.numeroFactura !== undefined) input.numeroFactura = body.numeroFactura
    if (body.valorCertificado !== undefined) input.valorCertificado = Number(body.valorCertificado)
    if (body.descuentoMateriales !== undefined) input.descuentoMateriales = Number(body.descuentoMateriales)
    if (body.pagada !== undefined) input.pagada = Boolean(body.pagada)
    if (body.elaboradoPorId !== undefined) input.elaboradoPorId = body.elaboradoPorId
    if (body.aprobadoPorId !== undefined) input.aprobadoPorId = body.aprobadoPorId
    if (body.estado !== undefined) input.estado = body.estado
    // === SEC-04: el factor solo lo escribe el DUEÑO (para otros roles
    // se ignora; la UI de no-DUEÑO ya lo envía como null) ===
    if (sesion.rol === 'DUEÑO' && body.factor !== undefined) {
      input.factor = body.factor === null ? null : Number(body.factor)
    }
    if (body.fecha !== undefined) {
      const fechaObj = new Date(body.fecha)
      input.fecha = fechaObj
      // Recalcular el mes a partir de la fecha (ignorar el 'mes' que
      // manda el cliente para evitar formatos incorrectos como "Julio 5").
      input.mes = calcularMes(fechaObj)
    }
    const actualizado = await certificacionRepository.actualizar(id, input)
    // v1.40.0: sello «Última edición» — quien modifica la certificación
    // (edición de datos, cambio de estado, marcar/desmarcar pagada).
    await certificacionRepository.registrarUltimaEdicion(id, sesion.usuarioId)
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
    // SEC-02: el recurso debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('certificacionObra', id, sesion)
    if (!check.ok) return check.response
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
