// ===================================================================
// API ROUTE: /api/objetos/[id]/actividades/avance
// ===================================================================
//   POST → PARTE DE AVANCE (v1.32.0): aplica de UNA vez los cambios
//   del avance real de varias actividades — el registro semanal de
//   la ejecución (la reunión de producción: «¿qué se hizo?»).
//
//   body: {
//     cambios: [{
//       id: string          (actividad del objeto)
//       progreso?: number   (0–100)
//       fechaInicioReal?: string | null   "YYYY-MM-DD"
//       fechaFinReal?: string | null       "YYYY-MM-DD"
//       terminada?: boolean (true → 100 % + fecha fin real)
//     }],
//     extenderPlazo?: boolean
//   }
//
//   - `terminada: true` fija progreso 100 y fecha fin real (hoy del
//     negocio si no viene); `false` reabre y limpia la fecha.
//   - VÍNCULO AL 100 % con el plazo del objeto (v1.28.2): las fechas
//     FINALES de cada fila (cambio + estado actual) se validan contra
//     el plazo; con extenderPlazo=true el plazo se ENSANCHA primero
//     (solo hacia afuera, v1.29.0) para cubrir las fechas reales.
//   - Todo o nada: la validación es previa y la aplicación es
//     transaccional (actualizarAvanceEnLote).
//
// Seguridad: sesión + pertenencia del OBJETO (SEC-02) + ejercicio
// abierto para escribir (SEC-03) + las actividades deben ser del
// objeto de la URL (no se aceptan ids cruzados).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { actividadCronogramaRepository, parsearFechaISO } from '@gestion/data/repositories/actividades-cronograma'
import { calcularExtensionPlazo, validarActividadEnPlazo, validarFilaAvance } from '@suite/modulo-construchub/domain/cronograma-actividades'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

interface CambioAvanceEntrada {
  id?: unknown
  progreso?: unknown
  fechaInicioReal?: unknown
  fechaFinReal?: unknown
  terminada?: unknown
}

const MAX_CAMBIOS = 500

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

    const body = (await request.json()) as { cambios?: CambioAvanceEntrada[]; extenderPlazo?: boolean }
    const crudos = Array.isArray(body.cambios) ? body.cambios : []
    if (crudos.length === 0) {
      return NextResponse.json({ error: 'El parte de avance viene vacío.' }, { status: 400 })
    }
    if (crudos.length > MAX_CAMBIOS) {
      return NextResponse.json(
        { error: `Máximo ${MAX_CAMBIOS} actividades por parte de avance.` },
        { status: 400 },
      )
    }

    // Normalizar entradas (id string; progreso número; fechas ISO).
    const cambios: {
      id: string
      progreso?: number
      fechaInicioReal?: string | null
      fechaFinReal?: string | null
      terminada?: boolean
    }[] = []
    for (const c of crudos) {
      if (typeof c.id !== 'string' || c.id.trim() === '') {
        return NextResponse.json({ error: 'Cada cambio necesita el id de su actividad.' }, { status: 400 })
      }
      const cambio: (typeof cambios)[number] = { id: c.id }
      if (c.progreso !== undefined) {
        const p = Number(c.progreso)
        if (!Number.isFinite(p)) {
          return NextResponse.json({ error: 'El avance debe ser un número.' }, { status: 400 })
        }
        cambio.progreso = p
      }
      if (c.fechaInicioReal !== undefined) {
        if (c.fechaInicioReal !== null && typeof c.fechaInicioReal !== 'string') {
          return NextResponse.json({ error: 'Fecha de inicio real inválida.' }, { status: 400 })
        }
        cambio.fechaInicioReal = c.fechaInicioReal
      }
      if (c.fechaFinReal !== undefined) {
        if (c.fechaFinReal !== null && typeof c.fechaFinReal !== 'string') {
          return NextResponse.json({ error: 'Fecha de fin real inválida.' }, { status: 400 })
        }
        cambio.fechaFinReal = c.fechaFinReal
      }
      if (c.terminada !== undefined) cambio.terminada = c.terminada === true
      cambios.push(cambio)
    }

    // Las actividades deben pertenecer AL OBJETO de la URL (vivas).
    const { actividades } = await actividadCronogramaRepository.listarPorObjeto(id)
    const porId = new Map(actividades.map((a) => [a.id, a]))
    const desconocidas = cambios.filter((c) => !porId.has(c.id))
    if (desconocidas.length > 0) {
      return NextResponse.json(
        { error: 'Una o más actividades no pertenecen a este objeto (o ya no existen).' },
        { status: 404 },
      )
    }

    // Validación de cada fila (semántica del avance) con el nombre de
    // la actividad para que el error diga DÓNDE mirar.
    const errores: string[] = []
    for (const c of cambios) {
      const actual = porId.get(c.id)
      if (!actual) continue
      const e = validarFilaAvance(
        {
          id: c.id,
          ...(c.progreso !== undefined ? { progreso: c.progreso } : {}),
          ...(c.fechaInicioReal !== undefined ? { fechaInicioReal: c.fechaInicioReal } : {}),
          ...(c.fechaFinReal !== undefined ? { fechaFinReal: c.fechaFinReal } : {}),
          ...(c.terminada !== undefined ? { terminada: c.terminada } : {}),
        },
        {
          ...actual,
          fechaInicio: actual.fechaInicio,
          fechaFin: actual.fechaFin,
          fechaInicioReal: actual.fechaInicioReal,
          fechaFinReal: actual.fechaFinReal,
        },
      )
      if (e) errores.push(`«${actual.nombre}»: ${e}`)
    }
    if (errores.length > 0) {
      return NextResponse.json({ error: errores.join(' ') }, { status: 400 })
    }

    // VÍNCULO AL 100 % con el plazo del objeto (v1.28.2/v1.29.0):
    // validar el resultado FINAL de cada fila; con extenderPlazo el
    // plazo se ensancha primero (solo hacia afuera).
    const plazoBD = await actividadCronogramaRepository.obtenerPlazoObjeto(id)
    const fechasFinales = cambios.map((c) => {
      const a = porId.get(c.id)
      return {
        fechaInicio: a?.fechaInicio ?? null,
        fechaFin: a?.fechaFin ?? null,
        fechaInicioReal:
          c.fechaInicioReal !== undefined ? c.fechaInicioReal : a?.fechaInicioReal ?? null,
        fechaFinReal: c.fechaFinReal !== undefined ? c.fechaFinReal : a?.fechaFinReal ?? null,
      }
    })
    let plazoValidar = { inicio: plazoBD.fechaInicio, fin: plazoBD.fechaFin }
    let plazoExtendido: { fechaInicio: string; fechaFin: string } | null = null
    if (body.extenderPlazo === true) {
      const propuesta = calcularExtensionPlazo(fechasFinales, plazoValidar)
      if (propuesta) {
        const nuevo = await actividadCronogramaRepository.extenderPlazoObjeto(
          id,
          propuesta.nuevoInicio,
          propuesta.nuevoFin,
        )
        plazoValidar = { inicio: nuevo.fechaInicio, fin: nuevo.fechaFin }
        plazoExtendido = {
          fechaInicio: nuevo.fechaInicio.toISOString().slice(0, 10),
          fechaFin: nuevo.fechaFin.toISOString().slice(0, 10),
        }
      }
    }
    const erroresPlazo: string[] = []
    cambios.forEach((c, i) => {
      const a = porId.get(c.id)
      if (!a) return
      const v = validarActividadEnPlazo(fechasFinales[i], plazoValidar)
      if (!v.ok) erroresPlazo.push(`«${a.nombre}»: ${v.errores.join(' ')}`)
    })
    if (erroresPlazo.length > 0) {
      // El plazo pudo ensancharse arriba: si aún falla, se informa sin
      // dejar datos a medias (la aplicación del parte aún no ocurrió).
      return NextResponse.json(
        {
          error: `Fuera del plazo del objeto: ${erroresPlazo.join(' ')} — marque «extender el plazo» para cubrir las fechas reales.`,
        },
        { status: 400 },
      )
    }

    const actualizadas = await actividadCronogramaRepository.actualizarAvanceEnLote(
      cambios.map((c) => ({
        id: c.id,
        ...(c.progreso !== undefined ? { progreso: c.progreso } : {}),
        ...(c.fechaInicioReal !== undefined
          ? { fechaInicioReal: parsearFechaISO(c.fechaInicioReal) }
          : {}),
        ...(c.fechaFinReal !== undefined ? { fechaFinReal: parsearFechaISO(c.fechaFinReal) } : {}),
        ...(c.terminada !== undefined ? { terminada: c.terminada } : {}),
      })),
    )
    // v1.41.0: sello «Última edición» — el parte de avance estampa a
    // quien lo firma en cada actividad tocada.
    await actividadCronogramaRepository.registrarUltimaEdicionLote(
      cambios.map((c) => c.id),
      sesion.usuarioId,
    )
    return NextResponse.json({ actualizadas, plazoExtendido })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al guardar el parte de avance'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
