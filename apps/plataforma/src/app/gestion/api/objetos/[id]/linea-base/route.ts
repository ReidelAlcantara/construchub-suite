// ===================================================================
// API ROUTE: /api/objetos/[id]/linea-base (v1.31.0)
// ===================================================================
// LÍNEA BASE del cronograma del objeto: la fotografía CONGELADA del
// plan aprobado. Comparar el plan actual contra ella distingue «el
// plan cambió» (replanificación) de «la obra se atrasó» (desempeño) —
// la base de cualquier reclamación contractual seria.
//
//   GET    → { lineas: LineaBaseCronogramaDTO[] }  (la primera es la
//            vigente; historial de congelamientos)
//   POST   → congela la línea base DESDE EL SERVIDOR con las
//            actividades vivas actuales (snapshot autoritativo) +
//            el plazo vigente. Body: { comentario?: string }.
//   DELETE → elimina UNA línea base (?id=…; acción deliberada, la
//            UI pide confirmación).
//
// Seguridad: sesión obligatoria + pertenencia del OBJETO al
// ejercicio activo (SEC-02) + escrituras bloqueadas si el ejercicio
// está cerrado (SEC-03 · FLU-01).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { actividadCronogramaRepository } from '@gestion/data/repositories/actividades-cronograma'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    const { id } = await params
    const pertenencia = await validarPertenenciaEjercicio('objetoObra', id, sesion)
    if (!pertenencia.ok) return pertenencia.response

    const lineas = await actividadCronogramaRepository.listarLineasBase(id)
    return NextResponse.json({ lineas })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar las líneas base'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    const { id } = await params
    const pertenencia = await validarPertenenciaEjercicio('objetoObra', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    let comentario: string | null = null
    try {
      const body = (await request.json()) as { comentario?: unknown }
      if (typeof body.comentario === 'string') comentario = body.comentario
    } catch {
      // body vacío: sin comentario
    }

    const creada = await actividadCronogramaRepository.crearLineaBase(
      id,
      sesion.ejercicioId,
      sesion.usuarioId,
      comentario,
    )
    return NextResponse.json({ lineaBase: creada }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al congelar la línea base'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    const { id: objetoId } = await params
    const pertenencia = await validarPertenenciaEjercicio('objetoObra', objetoId, sesion)
    if (!pertenencia.ok) return pertenencia.response
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const idLinea = request.nextUrl.searchParams.get('id')
    if (!idLinea) {
      return NextResponse.json(
        { error: 'Falta el id de la línea base a eliminar (?id=…)' },
        { status: 400 },
      )
    }

    // Verificar que la línea pertenece al objeto del path.
    const lineas = await actividadCronogramaRepository.listarLineasBase(objetoId)
    if (!lineas.some((l) => l.id === idLinea)) {
      return NextResponse.json({ error: 'Línea base no encontrada en este objeto' }, { status: 404 })
    }

    await actividadCronogramaRepository.eliminarLineaBase(idLinea)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar la línea base'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
