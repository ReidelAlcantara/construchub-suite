// ===================================================================
// API ROUTE: /api/objetos/[id]/actividades
// ===================================================================
// Cronograma de ACTIVIDADES CONSTRUCTIVAS del objeto de obra
// (v1.28.0):
//   GET  → { actividades, dependencias, importaciones } del objeto
//   POST → crea UNA actividad (edición manual)
//   PUT  → importación MASIVA: filas ya normalizadas (viene del
//          asistente de Excel o del asistente de imagen) + origen
//          ('EXCEL' | 'IMAGEN' | 'MANUAL') + nombre del archivo.
//
// Seguridad: sesión obligatoria + pertenencia del OBJETO al
// ejercicio activo (SEC-02) + escrituras bloqueadas si el ejercicio
// está cerrado (SEC-03 · FLU-01). Whitelist por campo (SEC-04).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { actividadCronogramaRepository, parsearFechaISO } from '@/data/repositories/actividades-cronograma'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import {
  validarPertenenciaEjercicio,
  requerirEjercicioAbierto,
} from '@/infrastructure/auth/authorization'

/** Fila normalizada del importador (misma forma que FilaImportada). */
interface FilaEntrada {
  codigo?: string | null
  nombre: string
  fechaInicio?: string | null
  fechaFin?: string | null
  duracionDias?: number | null
  esHito?: boolean
  progreso?: number | null
  costoPlanificado?: number | null
  responsable?: string | null
}

/** Valida una fila: devuelve el problema o null si es válida. */
function validarFila(f: FilaEntrada): string | null {
  if (!f.nombre || !f.nombre.trim()) return 'sin nombre'
  if (f.fechaFin && f.fechaInicio && f.fechaFin < f.fechaInicio) return 'fechas invertidas'
  if (f.duracionDias !== null && f.duracionDias !== undefined && f.duracionDias < 0) {
    return 'duración negativa'
  }
  return null
}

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

    const data = await actividadCronogramaRepository.listarPorObjeto(id)
    return NextResponse.json(data)
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar actividades'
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

    const body = (await request.json()) as FilaEntrada
    if (!body.nombre || !body.nombre.trim()) {
      return NextResponse.json({ error: 'El nombre de la actividad es obligatorio' }, { status: 400 })
    }
    if (body.fechaFin && body.fechaInicio && body.fechaFin < body.fechaInicio) {
      return NextResponse.json(
        { error: 'La fecha de fin no puede ser anterior a la de inicio' },
        { status: 400 },
      )
    }

    const actividad = await actividadCronogramaRepository.crear({
      objetoObraId: id,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
      codigo: body.codigo?.trim() || null,
      nombre: body.nombre.trim(),
      fechaInicio: parsearFechaISO(body.fechaInicio ?? null),
      fechaFin: parsearFechaISO(body.fechaFin ?? null),
      duracionDias: body.esHito ? 0 : body.duracionDias ?? null,
      esHito: body.esHito ?? false,
      progreso: body.progreso ?? 0,
      costoPlanificado: body.costoPlanificado ?? null,
      responsable: body.responsable?.trim() || null,
    })
    return NextResponse.json({ actividad }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear la actividad'
    return NextResponse.json({ error: mensaje }, { status: 400 })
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

    const body = (await request.json()) as {
      filas?: FilaEntrada[]
      origen?: 'EXCEL' | 'IMAGEN' | 'MANUAL'
      nombreArchivo?: string | null
    }
    const filas = body.filas ?? []
    if (filas.length === 0) {
      return NextResponse.json({ error: 'No hay filas para importar' }, { status: 400 })
    }
    if (filas.length > 500) {
      return NextResponse.json({ error: 'Máximo 500 filas por importación' }, { status: 400 })
    }
    const origen = body.origen === 'IMAGEN' ? 'IMAGEN' : body.origen === 'MANUAL' ? 'MANUAL' : 'EXCEL'

    // Separar válidas de inválidas (las inválidas se informan).
    const validas: FilaEntrada[] = []
    const problemas: string[] = []
    filas.forEach((f, i) => {
      const problema = validarFila(f)
      if (problema) problemas.push(`Fila ${i + 2}: ${problema}`)
      else validas.push(f)
    })
    if (validas.length === 0) {
      return NextResponse.json(
        { error: 'Ninguna fila es válida para importar', problemas },
        { status: 400 },
      )
    }

    const resultado = await actividadCronogramaRepository.importarEnLote(
      id,
      sesion.ejercicioId,
      sesion.usuarioId,
      validas.map((f) => ({
        objetoObraId: id,
        ejercicioId: sesion.ejercicioId as string,
        usuarioId: sesion.usuarioId,
        codigo: f.codigo?.trim() || null,
        nombre: f.nombre.trim(),
        fechaInicio: parsearFechaISO(f.fechaInicio ?? null),
        fechaFin: parsearFechaISO(f.fechaFin ?? null),
        duracionDias: f.esHito ? 0 : f.duracionDias ?? null,
        esHito: f.esHito ?? false,
        progreso: f.progreso ?? 0,
        costoPlanificado: f.costoPlanificado ?? null,
        responsable: f.responsable?.trim() || null,
      })),
      {
        origen,
        nombreArchivo: body.nombreArchivo ?? null,
        totalFilas: filas.length,
        advertencias: problemas.length > 0 ? problemas.join(' · ') : null,
      },
    )
    return NextResponse.json(
      { importadas: resultado.actividades.length, actividades: resultado.actividades, importacionId: resultado.importacionId, problemas },
      { status: 201 },
    )
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al importar actividades'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
