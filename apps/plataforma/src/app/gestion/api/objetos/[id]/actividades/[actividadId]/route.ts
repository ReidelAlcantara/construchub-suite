// ===================================================================
// API ROUTE: /api/objetos/[id]/actividades/[actividadId]
// ===================================================================
//   PATCH  → actualiza una actividad (plan, avance, pesos, hito...).
//            `terminada: true` fija progreso 100 y fecha real (hoy
//            si no viene); `terminada: false` reabre y limpia fecha.
//   DELETE → soft-delete de la actividad (corta sus dependencias).
//
// Seguridad: sesión + pertenencia del OBJETO (SEC-02) + ejercicio
// abierto para escribir (SEC-03) + la actividad debe ser del objeto
// de la URL (no se aceptan ids cruzados).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { actividadCronogramaRepository, parsearFechaISO } from '@gestion/data/repositories/actividades-cronograma'
import { calcularExtensionPlazo, validarActividadEnPlazo } from '@suite/modulo-construchub/domain/cronograma-actividades'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

interface CambiosEntrada {
  orden?: number
  codigo?: string | null
  nombre?: string
  descripcion?: string | null
  fechaInicio?: string | null
  fechaFin?: string | null
  duracionDias?: number | null
  esHito?: boolean
  progreso?: number
  fechaInicioReal?: string | null
  fechaFinReal?: string | null
  terminada?: boolean
  costoPlanificado?: number | null
  costoEjecutado?: number | null
  responsable?: string | null
  /** v1.29.0: pedir al servidor que ENSANCHE el plazo del objeto
   *  para cubrir las fechas finales de la actividad antes de
   *  validar. */
  extenderPlazo?: boolean
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; actividadId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    const { id, actividadId } = await params
    const pertenencia = await validarPertenenciaEjercicio('objetoObra', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    // La actividad debe pertenecer AL OBJETO de la URL.
    const actividad = await actividadCronogramaRepository.obtenerPorId(actividadId)
    if (!actividad || actividad.objetoObraId !== id) {
      return NextResponse.json({ error: 'Actividad no encontrada en este objeto' }, { status: 404 })
    }

    const body = (await request.json()) as CambiosEntrada
    if (body.nombre !== undefined && !body.nombre.trim()) {
      return NextResponse.json({ error: 'El nombre no puede quedar vacío' }, { status: 400 })
    }

    // VÍNCULO TOTAL con el cronograma de ejecución del objeto
    // (v1.28.2): se valida el resultado FINAL (lo que cambia + lo que
    // ya tenía la actividad), para que ninguna fecha quede fuera del
    // plazo [inicio, fin] del objeto.
    // v1.29.0: con extenderPlazo=true el plazo del objeto se
    // ENSANCHA primero (solo hacia afuera) para cubrir las fechas
    // finales de la actividad, y luego se valida.
    const plazoBD = await actividadCronogramaRepository.obtenerPlazoObjeto(id)
    const fechasFinales = {
      fechaInicio: body.fechaInicio !== undefined ? body.fechaInicio : actividad.fechaInicio,
      fechaFin: body.fechaFin !== undefined ? body.fechaFin : actividad.fechaFin,
      fechaInicioReal:
        body.fechaInicioReal !== undefined ? body.fechaInicioReal : actividad.fechaInicioReal,
      fechaFinReal: body.fechaFinReal !== undefined ? body.fechaFinReal : actividad.fechaFinReal,
    }
    let plazoValidar = { inicio: plazoBD.fechaInicio, fin: plazoBD.fechaFin }
    let plazoExtendido: { fechaInicio: string; fechaFin: string } | null = null
    if (body.extenderPlazo === true) {
      const propuesta = calcularExtensionPlazo([fechasFinales], plazoValidar)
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
    const validacion = validarActividadEnPlazo(fechasFinales, plazoValidar)
    if (!validacion.ok) {
      return NextResponse.json(
        {
          error: `Fuera del plazo del objeto (${validacion.rangoTexto}): ${validacion.errores.join(' ')}`,
        },
        { status: 400 },
      )
    }

    const actualizada = await actividadCronogramaRepository.actualizar(actividadId, {
      ...(body.orden !== undefined ? { orden: body.orden } : {}),
      ...(body.codigo !== undefined ? { codigo: body.codigo?.trim() || null } : {}),
      ...(body.nombre !== undefined ? { nombre: body.nombre.trim() } : {}),
      ...(body.descripcion !== undefined ? { descripcion: body.descripcion } : {}),
      ...(body.fechaInicio !== undefined ? { fechaInicio: parsearFechaISO(body.fechaInicio) } : {}),
      ...(body.fechaFin !== undefined ? { fechaFin: parsearFechaISO(body.fechaFin) } : {}),
      ...(body.duracionDias !== undefined ? { duracionDias: body.duracionDias } : {}),
      ...(body.esHito !== undefined ? { esHito: body.esHito } : {}),
      ...(body.progreso !== undefined ? { progreso: body.progreso } : {}),
      ...(body.fechaInicioReal !== undefined
        ? { fechaInicioReal: parsearFechaISO(body.fechaInicioReal) }
        : {}),
      ...(body.fechaFinReal !== undefined ? { fechaFinReal: parsearFechaISO(body.fechaFinReal) } : {}),
      ...(body.terminada !== undefined ? { terminada: body.terminada } : {}),
      ...(body.costoPlanificado !== undefined ? { costoPlanificado: body.costoPlanificado } : {}),
      ...(body.costoEjecutado !== undefined ? { costoEjecutado: body.costoEjecutado } : {}),
      ...(body.responsable !== undefined ? { responsable: body.responsable?.trim() || null } : {}),
    })
    // v1.41.0: sello «Última edición» — quien edita la actividad
    // (plan, avance, pesos, hito) queda estampado.
    await actividadCronogramaRepository.registrarUltimaEdicion(actividadId, sesion.usuarioId)
    return NextResponse.json({ actividad: actualizada, plazoExtendido })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar la actividad'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; actividadId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    const { id, actividadId } = await params
    const pertenencia = await validarPertenenciaEjercicio('objetoObra', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const actividad = await actividadCronogramaRepository.obtenerPorId(actividadId)
    if (!actividad || actividad.objetoObraId !== id) {
      return NextResponse.json({ error: 'Actividad no encontrada en este objeto' }, { status: 404 })
    }

    await actividadCronogramaRepository.eliminar(actividadId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar la actividad'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
