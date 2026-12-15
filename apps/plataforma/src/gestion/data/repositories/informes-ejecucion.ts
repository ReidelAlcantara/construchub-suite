// ===================================================================
// CAPA DE DATOS - Repositorio de Informes de Ejecución de Inversiones
// ===================================================================
// Gestiona los informes periódicos del estado de la inversión de
// cada OBJETO de obra (v1.23.0).
//
// Operaciones:
//   - listarPorObjeto(id): informes del objeto, del más reciente al
//     más antiguo (excluye soft-delete)
//   - obtenerUltimoPorObjeto(id): el último informe elaborado (para
//     la Ficha de Objetos del módulo Informes)
//   - crearInforme: persiste el informe ya snapshotado (los actores
//     y estadísticas del cronograma los calcula quien llama)
//   - eliminarInforme: soft-delete (conserva el histórico)
// ===================================================================

import { db } from '@gestion/lib/db'

/** DTO de un informe de ejecución de inversiones (tal cual al crear). */
export interface InformeEjecucionDTO {
  id: string
  objetoObraId: string
  ejercicioId: string
  usuarioId: string
  /** Quién elaboró el informe. */
  elaboradoPor: string | null
  /** Fecha de elaboración (ISO string). */
  fecha: string
  // === Snapshot de actores ===
  inversionista: string | null
  operador: string | null
  nombreObjeto: string
  ejecutor: string | null
  // === Snapshot del cronograma de ejecución ===
  cronogramaInicio: string | null
  cronogramaFin: string | null
  cronogramaModalidad: string
  cronogramaDiasTotales: number | null
  cronogramaDiasTranscurridos: number | null
  cronogramaPorcientoReal: number | null
  cronogramaSituacion: string | null
  // === Redacción del informe ===
  estadoInversion: string
  estadoSuministros: string
  afectaciones: string
  createdAt: string
  updatedAt: string
}

/** Datos para persistir un informe ya snapshotado. */
export interface CrearInformeEjecucionDatos {
  objetoObraId: string
  ejercicioId: string
  usuarioId: string
  fecha: Date
  inversionista: string | null
  operador: string | null
  nombreObjeto: string
  ejecutor: string | null
  cronogramaInicio: Date | null
  cronogramaFin: Date | null
  cronogramaModalidad: string
  cronogramaDiasTotales: number | null
  cronogramaDiasTranscurridos: number | null
  cronogramaPorcientoReal: number | null
  cronogramaSituacion: string | null
  estadoInversion: string
  estadoSuministros: string
  afectaciones: string
}

/** Mapea una fila de BD al DTO (fechas → ISO string). */
function mapInforme(p: {
  id: string
  objetoObraId: string
  ejercicioId: string
  usuarioId: string
  usuario?: { nombre: string } | null
  fecha: Date
  inversionista: string | null
  operador: string | null
  nombreObjeto: string
  ejecutor: string | null
  cronogramaInicio: Date | null
  cronogramaFin: Date | null
  cronogramaModalidad: string
  cronogramaDiasTotales: number | null
  cronogramaDiasTranscurridos: number | null
  cronogramaPorcientoReal: number | null
  cronogramaSituacion: string | null
  estadoInversion: string
  estadoSuministros: string
  afectaciones: string
  createdAt: Date
  updatedAt: Date
}): InformeEjecucionDTO {
  return {
    id: p.id,
    objetoObraId: p.objetoObraId,
    ejercicioId: p.ejercicioId,
    usuarioId: p.usuarioId,
    elaboradoPor: p.usuario?.nombre ?? null,
    fecha: p.fecha.toISOString(),
    inversionista: p.inversionista,
    operador: p.operador,
    nombreObjeto: p.nombreObjeto,
    ejecutor: p.ejecutor,
    cronogramaInicio: p.cronogramaInicio ? p.cronogramaInicio.toISOString() : null,
    cronogramaFin: p.cronogramaFin ? p.cronogramaFin.toISOString() : null,
    cronogramaModalidad: p.cronogramaModalidad,
    cronogramaDiasTotales: p.cronogramaDiasTotales,
    cronogramaDiasTranscurridos: p.cronogramaDiasTranscurridos,
    cronogramaPorcientoReal: p.cronogramaPorcientoReal,
    cronogramaSituacion: p.cronogramaSituacion,
    estadoInversion: p.estadoInversion,
    estadoSuministros: p.estadoSuministros,
    afectaciones: p.afectaciones,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }
}

const INCLUDE = {
  usuario: { select: { nombre: true } },
} as const

/** Informes de un objeto, del más reciente al más antiguo. */
async function listarPorObjeto(objetoObraId: string): Promise<InformeEjecucionDTO[]> {
  const filas = await db.informeEjecucionInversion.findMany({
    where: { objetoObraId, deletedAt: null },
    orderBy: [{ fecha: 'desc' }, { createdAt: 'desc' }],
    include: INCLUDE,
  })
  return filas.map(mapInforme)
}

/** Último informe elaborado de un objeto (o null si nunca hubo). */
async function obtenerUltimoPorObjeto(objetoObraId: string): Promise<InformeEjecucionDTO | null> {
  const fila = await db.informeEjecucionInversion.findFirst({
    where: { objetoObraId, deletedAt: null },
    orderBy: [{ fecha: 'desc' }, { createdAt: 'desc' }],
    include: INCLUDE,
  })
  return fila ? mapInforme(fila) : null
}

/** Persiste un informe ya snapshotado. */
async function crearInforme(datos: CrearInformeEjecucionDatos): Promise<InformeEjecucionDTO> {
  const fila = await db.informeEjecucionInversion.create({
    data: {
      objetoObraId: datos.objetoObraId,
      ejercicioId: datos.ejercicioId,
      usuarioId: datos.usuarioId,
      fecha: datos.fecha,
      inversionista: datos.inversionista,
      operador: datos.operador,
      nombreObjeto: datos.nombreObjeto,
      ejecutor: datos.ejecutor,
      cronogramaInicio: datos.cronogramaInicio,
      cronogramaFin: datos.cronogramaFin,
      cronogramaModalidad: datos.cronogramaModalidad,
      cronogramaDiasTotales: datos.cronogramaDiasTotales,
      cronogramaDiasTranscurridos: datos.cronogramaDiasTranscurridos,
      cronogramaPorcientoReal: datos.cronogramaPorcientoReal,
      cronogramaSituacion: datos.cronogramaSituacion,
      estadoInversion: datos.estadoInversion,
      estadoSuministros: datos.estadoSuministros,
      afectaciones: datos.afectaciones,
    },
    include: INCLUDE,
  })
  return mapInforme(fila)
}

/** Soft-delete: conserva el histórico para auditoría. */
async function eliminarInforme(id: string): Promise<void> {
  await db.informeEjecucionInversion.update({
    where: { id },
    data: { deletedAt: new Date() },
  })
}

export const informeEjecucionRepository = {
  listarPorObjeto,
  obtenerUltimoPorObjeto,
  crearInforme,
  eliminarInforme,
}
