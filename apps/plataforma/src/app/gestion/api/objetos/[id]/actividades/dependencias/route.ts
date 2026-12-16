// ===================================================================
// API ROUTE: /api/objetos/[id]/actividades/dependencias
// ===================================================================
// Dependencias entre actividades del objeto (la RED CPM):
//   POST   → { predecesoraId, sucesoraId, tipo ('FS'|'SS'|'FF'|
//             'SF'), lagDias } — crea o actualiza el vínculo (una
//             sola dependencia por par). RECHAZA si el vínculo
//             cerraría un CICLO (se valida con la red completa).
//   DELETE → { id } | { predecesoraId, sucesoraId } — corta el
//             vínculo.
//
// Seguridad: sesión + pertenencia del OBJETO (SEC-02) + ejercicio
// abierto (SEC-03). Ambas actividades deben ser del mismo objeto.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { actividadCronogramaRepository } from '@gestion/data/repositories/actividades-cronograma'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'
import {
  calcularRedCPM,
  esTipoRelacion,
  type DatosActividad,
} from '@suite/modulo-construchub/domain/cronograma-actividades'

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

    const body = (await request.json()) as {
      predecesoraId?: string
      sucesoraId?: string
      tipo?: string
      lagDias?: number
    }
    if (!body.predecesoraId || !body.sucesoraId) {
      return NextResponse.json({ error: 'Faltan las actividades del vínculo' }, { status: 400 })
    }
    if (!esTipoRelacion(body.tipo)) {
      return NextResponse.json({ error: 'Tipo de vínculo inválido' }, { status: 400 })
    }
    const lagDias = Number.isFinite(body.lagDias) ? Math.round(body.lagDias as number) : 0

    // Validación de CICLO: armar la red con el vínculo propuesto y
    // rechazar si cierra un circuito (calcularRedCPM lo detecta).
    const { actividades, dependencias } = await actividadCronogramaRepository.listarPorObjeto(id)
    const simuladas = [
      ...dependencias.filter(
        (d) => !(d.predecesoraId === body.predecesoraId && d.sucesoraId === body.sucesoraId),
      ),
      { id: 'nueva', predecesoraId: body.predecesoraId, sucesoraId: body.sucesoraId, tipo: body.tipo, lagDias },
    ]
    const planas: DatosActividad[] = actividades.map((a) => ({
      id: a.id,
      orden: a.orden,
      codigo: a.codigo,
      nombre: a.nombre,
      descripcion: a.descripcion,
      fechaInicio: a.fechaInicio,
      fechaFin: a.fechaFin,
      duracionDias: a.duracionDias,
      esHito: a.esHito,
      progreso: a.progreso,
      fechaInicioReal: a.fechaInicioReal,
      fechaFinReal: a.fechaFinReal,
      terminada: a.terminada,
      costoPlanificado: a.costoPlanificado,
      costoEjecutado: a.costoEjecutado,
      responsable: a.responsable,
    }))
    const red = calcularRedCPM(planas, simuladas)
    if (red.hayCiclos) {
      return NextResponse.json(
        {
          error:
            'Ese vínculo cerraría un CICLO en la red (A→B→…→A). Revise las dependencias: un ciclo no tiene solución de calendario.',
        },
        { status: 400 },
      )
    }

    const dependencia = await actividadCronogramaRepository.crearDependencia({
      predecesoraId: body.predecesoraId,
      sucesoraId: body.sucesoraId,
      tipo: body.tipo,
      lagDias,
    })
    // v1.41.0: sello «Última edición» — crear un vínculo edita AMBAS
    // actividades (predecesora y sucesora).
    await actividadCronogramaRepository.registrarUltimaEdicionLote(
      [body.predecesoraId, body.sucesoraId],
      sesion.usuarioId,
    )
    return NextResponse.json({ dependencia }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear la dependencia'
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
    const { id } = await params
    const pertenencia = await validarPertenenciaEjercicio('objetoObra', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const body = (await request.json().catch(() => ({}))) as {
      id?: string
      predecesoraId?: string
      sucesoraId?: string
    }
    if (body.id) {
      // Cortar por id: verificar que el vínculo pertenece al objeto.
      const { dependencias } = await actividadCronogramaRepository.listarPorObjeto(id)
      const objetivo = dependencias.find((d) => d.id === body.id)
      if (!objetivo) {
        return NextResponse.json({ error: 'Dependencia no encontrada en este objeto' }, { status: 404 })
      }
      await actividadCronogramaRepository.eliminarDependencia(body.id)
      // v1.41.0: cortar el vínculo edita ambas actividades.
      await actividadCronogramaRepository.registrarUltimaEdicionLote(
        [objetivo.predecesoraId, objetivo.sucesoraId],
        sesion.usuarioId,
      )
      return NextResponse.json({ ok: true })
    }
    if (body.predecesoraId && body.sucesoraId) {
      const { dependencias } = await actividadCronogramaRepository.listarPorObjeto(id)
      const objetivo = dependencias.find(
        (d) => d.predecesoraId === body.predecesoraId && d.sucesoraId === body.sucesoraId,
      )
      if (!objetivo) {
        return NextResponse.json({ error: 'Dependencia no encontrada' }, { status: 404 })
      }
      await actividadCronogramaRepository.eliminarDependencia(objetivo.id)
      // v1.41.0: cortar el vínculo edita ambas actividades.
      await actividadCronogramaRepository.registrarUltimaEdicionLote(
        [objetivo.predecesoraId, objetivo.sucesoraId],
        sesion.usuarioId,
      )
      return NextResponse.json({ ok: true })
    }
    return NextResponse.json({ error: 'Indique la dependencia a eliminar' }, { status: 400 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar la dependencia'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
