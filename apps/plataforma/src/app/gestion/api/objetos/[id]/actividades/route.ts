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
import { actividadCronogramaRepository, parsearFechaISO } from '@gestion/data/repositories/actividades-cronograma'
import { calcularExtensionPlazo, validarActividadEnPlazo } from '@suite/modulo-construchub/domain/cronograma-actividades'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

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
  /** v1.32.0: fechas reales al crear (inicio real / fin real). */
  fechaInicioReal?: string | null
  fechaFinReal?: string | null
  terminada?: boolean
  /** v1.29.0: pedir al servidor que ENSANCHE el plazo del objeto
   *  para cubrir las fechas de esta fila antes de validar. */
  extenderPlazo?: boolean
}

/** Plazo del objeto para el vínculo total (nulls si no tiene fechas). */
type PlazoBD = { fechaInicio: Date | null; fechaFin: Date | null }

/** Convierte el plazo de la BD al PlazoObjeto del dominio. */
function aPlazoObjeto(p: PlazoBD): { inicio: Date | null; fin: Date | null } {
  return { inicio: p.fechaInicio, fin: p.fechaFin }
}

/** Valida una fila: devuelve el problema o null si es válida. */
function validarFila(f: FilaEntrada, plazo: PlazoBD | null): string | null {
  if (!f.nombre || !f.nombre.trim()) return 'sin nombre'
  if (f.fechaFin && f.fechaInicio && f.fechaFin < f.fechaInicio) return 'fechas invertidas'
  if (f.duracionDias !== null && f.duracionDias !== undefined && f.duracionDias < 0) {
    return 'duración negativa'
  }
  // VÍNCULO TOTAL con el cronograma de ejecución (v1.28.2): ninguna
  // fecha de actividad puede salirse del plazo del objeto.
  if (plazo && plazo.fechaInicio && plazo.fechaFin) {
    const v = validarActividadEnPlazo(f, aPlazoObjeto(plazo))
    if (!v.ok) return v.errores[0] ?? 'fuera del plazo del objeto'
  }
  return null
}

/** "YYYY-MM-DD" de un Date a medianoche UTC. */
function isoDia(d: Date): string {
  return d.toISOString().slice(0, 10)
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
    // v1.32.0: coherencia de las fechas reales.
    if (
      body.fechaInicioReal &&
      body.fechaFinReal &&
      body.fechaFinReal < body.fechaInicioReal
    ) {
      return NextResponse.json(
        { error: 'La fecha real de fin no puede ser anterior a la de inicio real' },
        { status: 400 },
      )
    }
    if (body.terminada === true && !body.fechaFinReal) {
      return NextResponse.json(
        { error: 'Al marcar terminada, indique la fecha real de terminación' },
        { status: 400 },
      )
    }

    // VÍNCULO TOTAL con el cronograma de ejecución del objeto
    // (v1.28.2): toda fecha de la actividad dentro del plazo.
    // v1.29.0: con extenderPlazo=true el servidor ENSANCHA primero el
    // plazo del objeto (solo hacia afuera) para cubrir las fechas de
    // esta actividad, y luego valida — así el vínculo se mantiene al
    // 100 % sin descartar datos.
    const plazoBD = await actividadCronogramaRepository.obtenerPlazoObjeto(id)
    let plazoValidar = aPlazoObjeto(plazoBD)
    let plazoExtendido: { fechaInicio: string; fechaFin: string } | null = null
    if (body.extenderPlazo === true) {
      const propuesta = calcularExtensionPlazo([body], plazoValidar)
      if (propuesta) {
        const nuevo = await actividadCronogramaRepository.extenderPlazoObjeto(
          id,
          propuesta.nuevoInicio,
          propuesta.nuevoFin,
        )
        plazoValidar = { inicio: nuevo.fechaInicio, fin: nuevo.fechaFin }
        plazoExtendido = { fechaInicio: isoDia(nuevo.fechaInicio), fechaFin: isoDia(nuevo.fechaFin) }
      }
    }
    const validacion = validarActividadEnPlazo(body, plazoValidar)
    if (!validacion.ok) {
      return NextResponse.json(
        {
          error: `Fuera del plazo del objeto (${validacion.rangoTexto}): ${validacion.errores.join(' ')}`,
        },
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
      progreso: body.terminada === true ? 100 : body.progreso ?? 0,
      fechaInicioReal: parsearFechaISO(body.fechaInicioReal ?? null),
      fechaFinReal: parsearFechaISO(body.fechaFinReal ?? null),
      terminada: body.terminada === true,
      costoPlanificado: body.costoPlanificado ?? null,
      responsable: body.responsable?.trim() || null,
    })
    return NextResponse.json({ actividad, plazoExtendido }, { status: 201 })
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
      /** v1.29.0: ENSANCHAR el plazo del objeto para cubrir TODAS las
       *  fechas del cronograma importado, en lugar de descartar las
       *  filas que caen fuera de él. */
      extenderPlazo?: boolean
    }
    const filas = body.filas ?? []
    if (filas.length === 0) {
      return NextResponse.json({ error: 'No hay filas para importar' }, { status: 400 })
    }
    if (filas.length > 500) {
      return NextResponse.json({ error: 'Máximo 500 filas por importación' }, { status: 400 })
    }
    const origen = body.origen === 'IMAGEN' ? 'IMAGEN' : body.origen === 'MANUAL' ? 'MANUAL' : 'EXCEL'

    // VÍNCULO TOTAL con el cronograma de ejecución (v1.28.2): las
    // filas con fechas fuera del plazo del objeto se descartan con
    // su advertencia (la importación es transaccional y auditada).
    // v1.29.0: con extenderPlazo=true el plazo del objeto se
    // ENSANCHA primero (solo hacia afuera) al rango del cronograma
    // importado — así entran TODAS las filas y el vínculo sigue
    // intacto.
    let plazo = await actividadCronogramaRepository.obtenerPlazoObjeto(id)
    let plazoExtendido: { fechaInicio: string; fechaFin: string } | null = null
    if (body.extenderPlazo === true) {
      const propuesta = calcularExtensionPlazo(filas, aPlazoObjeto(plazo))
      if (propuesta) {
        const nuevo = await actividadCronogramaRepository.extenderPlazoObjeto(
          id,
          propuesta.nuevoInicio,
          propuesta.nuevoFin,
        )
        plazo = { fechaInicio: nuevo.fechaInicio, fechaFin: nuevo.fechaFin }
        plazoExtendido = { fechaInicio: isoDia(nuevo.fechaInicio), fechaFin: isoDia(nuevo.fechaFin) }
      }
    }

    // Separar válidas de inválidas (las inválidas se informan).
    const validas: FilaEntrada[] = []
    const problemas: string[] = []
    filas.forEach((f, i) => {
      const problema = validarFila(f, plazo)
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
      { importadas: resultado.actividades.length, actividades: resultado.actividades, importacionId: resultado.importacionId, problemas, plazoExtendido },
      { status: 201 },
    )
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al importar actividades'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
