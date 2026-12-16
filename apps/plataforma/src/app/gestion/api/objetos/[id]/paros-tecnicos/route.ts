// ===================================================================
// API ROUTE: /api/objetos/[id]/paros-tecnicos (v1.31.0)
// ===================================================================
// Días de PARO TÉCNICO del objeto: ciclones, lluvias intensas, falta
// de materiales o transporte, apagones prolongados, roturas de
// equipo… días en que la obra estuvo detenida por causas ajenas al
// ritmo del ejecutor. NO CONSUMEN PLAZO en ninguna modalidad: el
// atraso se cuenta sin ellos (atraso honesto).
//
//   GET → { paros: ParoTecnico[] }  del objeto
//   PUT → { paros }  reemplaza la lista completa (validada por el
//          dominio: fechas ISO, inicio ≤ fin, motivo ≤ 120, ≤ 200)
//
// Seguridad: sesión obligatoria + pertenencia del OBJETO al
// ejercicio activo (SEC-02) + escrituras bloqueadas si el ejercicio
// está cerrado (SEC-03 · FLU-01).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { actividadCronogramaRepository } from '@gestion/data/repositories/actividades-cronograma'
import { normalizarParosTecnicos, type ParoTecnico } from '@suite/modulo-construchub/domain/cronograma'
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

    const paros = await actividadCronogramaRepository.obtenerParosTecnicos(id)
    return NextResponse.json({ paros })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar los paros técnicos'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function PUT(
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

    const body = (await request.json()) as { paros?: unknown }
    const { paros, errores } = normalizarParosTecnicos(body.paros)
    if (errores.length > 0) {
      return NextResponse.json({ error: errores.join(' · ') }, { status: 400 })
    }
    const guardados: ParoTecnico[] =
      await actividadCronogramaRepository.guardarParosTecnicos(id, paros)
    return NextResponse.json({ paros: guardados })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al guardar los paros técnicos'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
