// ===================================================================
// API ROUTE: /api/informes-ejecucion
// ===================================================================
// Informe de Ejecución de Inversiones de cada OBJETO de obra
// (v1.23.0): registro periódico del avance por constructor,
// afectaciones, estado de los suministros, etc.
//
//   GET  ?objetoObraId=ID [&modalidad=]  -> informes del objeto,
//        del más reciente al más antiguo.
//   POST -> elabora un informe nuevo. El servidor construye el
//        SNAPSHOT: actores (inversionista del objeto, operador =
//        cadena hotelera de la obra, nombre del objeto, ejecutor =
//        constructor contratado) y estadísticas del cronograma de
//        ejecución AS OF LA FECHA DEL INFORME (plan 100% días
//        totales, real % días transcurridos, situación de
//        atraso/pendientes), contadas en la modalidad indicada.
//
// Seguridad: sesión obligatoria + pertenencia al ejercicio activo
// (SEC-02) + escrituras bloqueadas si el ejercicio está cerrado
// (SEC-03 · FLU-01).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { informeEjecucionRepository } from '@gestion/data/repositories/informes-ejecucion'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'
import { crearInformeEjecucionSchema, formatZodErrors } from '@gestion/lib/validation-schemas'
import {
  calcularEstadoCronograma,
  estadisticasCronograma,
  normalizarModalidad,
  pluralDiasHabiles,
  type ModalidadDiasPlazo,
} from '@suite/modulo-construchub/domain/cronograma'
import { logger } from '@gestion/lib/logger'

/** Situación del cronograma en una línea, según el estado calculado. */
function situacionCronograma(
  estado: ReturnType<typeof calcularEstadoCronograma>,
  modalidad: ModalidadDiasPlazo,
): string | null {
  const unidad = (n: number | null) => (n === null ? '' : ` ${pluralDiasHabiles(n, modalidad)}`)
  switch (estado.estado) {
    case 'sin-cronograma':
      return null
    case 'atrasada':
      return `Atrasado${estado.dias !== null ? ` por ${estado.dias}${unidad(estado.dias)}` : ''}`
    case 'en-termino':
      return estado.dias === 0
        ? 'Vence hoy'
        : `En fecha, ${estado.dias}${unidad(estado.dias)} pendientes`
    default:
      // terminada-en-plazo / terminada-adelanto / terminada-atraso:
      // la etiqueta del dominio ya resume el resultado.
      return estado.etiqueta
  }
}

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const objetoObraId = searchParams.get('objetoObraId')
    if (!objetoObraId) {
      return NextResponse.json({ error: 'Falta objetoObraId' }, { status: 400 })
    }
    // SEC-02: el objeto debe pertenecer al ejercicio contable activo.
    const pertObjeto = await validarPertenenciaEjercicio('objetoObra', objetoObraId, sesion)
    if (!pertObjeto.ok) return pertObjeto.response

    const informes = await informeEjecucionRepository.listarPorObjeto(objetoObraId)
    return NextResponse.json({ informes })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar informes'
    logger.exception('[API] Error al listar informes de ejecución', error)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }

    const body = await request.json()
    const parsed = crearInformeEjecucionSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Error de validación', details: formatZodErrors(parsed.error) },
        { status: 400 },
      )
    }
    const data = parsed.data

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    // SEC-02: el objeto destino debe pertenecer al ejercicio activo.
    const pertObjeto = await validarPertenenciaEjercicio('objetoObra', data.objetoObraId, sesion)
    if (!pertObjeto.ok) return pertObjeto.response

    // === Consulta del objeto + obra (fuente del snapshot) ===
    const objeto = await db.objetoObra.findUnique({
      where: { id: data.objetoObraId },
      include: {
        obra: { select: { id: true, nombre: true, cadenaHotelera: true } },
      },
    })
    if (!objeto) {
      return NextResponse.json({ error: 'Objeto de obra no encontrado' }, { status: 404 })
    }

    // Fecha de elaboración: la indicada (YYYY-MM-DD a medianoche UTC)
    // o hoy por defecto.
    const fechaInforme = data.fecha
      ? new Date(`${data.fecha}T00:00:00Z`)
      : new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z')

    // === Snapshot del cronograma de ejecución (si procede) ===
    // Modalidad: la preferencia del negocio que llega como ?modalidad=
    // (la misma que usa el selector del cronograma en el cliente).
    const modalidadParam = request.nextUrl.searchParams.get('modalidad')
    const modalidad: ModalidadDiasPlazo = normalizarModalidad(modalidadParam)

    const datosCronograma = {
      fechaInicio: objeto.fechaInicio,
      fechaFin: objeto.fechaFin,
      terminada: objeto.terminada,
      fechaFinReal: objeto.fechaFinReal,
    }
    // Estadísticas y estado AS OF la fecha del informe (histórico).
    const stats = estadisticasCronograma(datosCronograma, fechaInforme, modalidad)
    const estadoCronograma = calcularEstadoCronograma(
      datosCronograma,
      fechaInforme,
      'objeto',
      modalidad,
    )

    const informe = await informeEjecucionRepository.crearInforme({
      objetoObraId: objeto.id,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
      fecha: fechaInforme,
      // Actores (tal cual al elaborar).
      inversionista: objeto.entidadInversionistaNombre ?? null,
      operador: objeto.obra?.cadenaHotelera ?? null,
      nombreObjeto: objeto.nombre,
      ejecutor: objeto.constructorContratado ?? null,
      // Cronograma (si procede).
      cronogramaInicio: objeto.fechaInicio,
      cronogramaFin: objeto.fechaFin,
      cronogramaModalidad: modalidad,
      cronogramaDiasTotales: stats ? stats.diasTotales : null,
      cronogramaDiasTranscurridos: stats ? stats.diasTranscurridos : null,
      cronogramaPorcientoReal: stats ? Math.round(stats.progreso * 1000) / 10 : null,
      cronogramaSituacion: situacionCronograma(estadoCronograma, modalidad),
      // Redacción del usuario.
      estadoInversion: data.estadoInversion,
      estadoSuministros: data.estadoSuministros,
      afectaciones: data.afectaciones ?? '',
    })

    return NextResponse.json({ informe }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear el informe'
    logger.exception('[API] Error al crear informe de ejecución', error)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
