// ===================================================================
// CAPA DE DATOS - Repositorio de Actividades del Cronograma
// ===================================================================
// Gestiona el cronograma de ACTIVIDADES CONSTRUCTIVAS de cada
// objeto de obra (v1.28.0):
//   - Actividades (plan, avance real, pesos financieros, hitos).
//   - Dependencias entre actividades (red CPM: FS/SS/FF/SF + lag).
//   - Auditoría de importaciones masivas (Excel / imagen asistida).
//
// Soft-delete en actividades (conserva auditoría); las dependencias
// se eliminan en CASCADA real al borrar una actividad (no tienen
// sentido huérfanas). Los cálculos (CPM, atrasos, curva S) NUNCA se
// persisten: los calcula el dominio en runtime.
// ===================================================================

import { db } from '@/lib/db'
import { hoyNegocio } from '@/domain/cronograma'
import {
  RELACION_DESDE_PRISMA,
  RELACION_HACIA_PRISMA,
  type TipoRelacion,
} from '@/domain/cronograma-actividades'
import type { TipoRelacionActividad as RelacionPrisma } from '@prisma/client'

// -------------------------------------------------------------------
// DTOs (fechas → ISO string, Decimal → number)
// -------------------------------------------------------------------

export interface ActividadCronogramaDTO {
  id: string
  objetoObraId: string
  orden: number
  codigo: string | null
  nombre: string
  descripcion: string | null
  fechaInicio: string | null
  fechaFin: string | null
  duracionDias: number | null
  esHito: boolean
  progreso: number
  fechaInicioReal: string | null
  fechaFinReal: string | null
  terminada: boolean
  costoPlanificado: number | null
  costoEjecutado: number | null
  responsable: string | null
  createdAt: string
  updatedAt: string
}

export interface DependenciaActividadDTO {
  id: string
  predecesoraId: string
  sucesoraId: string
  tipo: TipoRelacion
  lagDias: number
}

export interface ImportacionCronogramaDTO {
  id: string
  origen: 'EXCEL' | 'IMAGEN' | 'MANUAL'
  nombreArchivo: string | null
  totalFilas: number
  filasImportadas: number
  advertencias: string | null
  createdAt: string
}

// -------------------------------------------------------------------
// Mapeo fila BD → DTO
// -------------------------------------------------------------------

type ActividadFila = {
  id: string
  objetoObraId: string
  orden: number
  codigo: string | null
  nombre: string
  descripcion: string | null
  fechaInicio: Date | null
  fechaFin: Date | null
  duracionDias: number | null
  esHito: boolean
  progreso: number
  fechaInicioReal: Date | null
  fechaFinReal: Date | null
  terminada: boolean
  costoPlanificado: { toNumber(): number } | null
  costoEjecutado: { toNumber(): number } | null
  responsable: string | null
  createdAt: Date
  updatedAt: Date
}

function mapActividad(p: ActividadFila): ActividadCronogramaDTO {
  return {
    id: p.id,
    objetoObraId: p.objetoObraId,
    orden: p.orden,
    codigo: p.codigo,
    nombre: p.nombre,
    descripcion: p.descripcion,
    fechaInicio: p.fechaInicio ? p.fechaInicio.toISOString() : null,
    fechaFin: p.fechaFin ? p.fechaFin.toISOString() : null,
    duracionDias: p.duracionDias,
    esHito: p.esHito,
    progreso: p.progreso,
    fechaInicioReal: p.fechaInicioReal ? p.fechaInicioReal.toISOString() : null,
    fechaFinReal: p.fechaFinReal ? p.fechaFinReal.toISOString() : null,
    terminada: p.terminada,
    costoPlanificado: p.costoPlanificado ? p.costoPlanificado.toNumber() : null,
    costoEjecutado: p.costoEjecutado ? p.costoEjecutado.toNumber() : null,
    responsable: p.responsable,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }
}

function mapDependencia(p: {
  id: string
  predecesoraId: string
  sucesoraId: string
  tipo: string
  lagDias: number
}): DependenciaActividadDTO {
  return {
    id: p.id,
    predecesoraId: p.predecesoraId,
    sucesoraId: p.sucesoraId,
    tipo: RELACION_DESDE_PRISMA[p.tipo] ?? 'FS',
    lagDias: p.lagDias,
  }
}

/** "YYYY-MM-DD" (o null/'' → null) a medianoche UTC. */
export function parsearFechaISO(valor: string | null | undefined): Date | null {
  if (!valor) return null
  const d = new Date(`${valor.slice(0, 10)}T00:00:00.000Z`)
  return Number.isNaN(d.getTime()) ? null : d
}

// -------------------------------------------------------------------
// Entradas de escritura
// -------------------------------------------------------------------

export interface CrearActividadDatos {
  objetoObraId: string
  ejercicioId: string
  usuarioId: string
  orden?: number
  codigo?: string | null
  nombre: string
  descripcion?: string | null
  fechaInicio?: Date | null
  fechaFin?: Date | null
  duracionDias?: number | null
  esHito?: boolean
  progreso?: number
  fechaInicioReal?: Date | null
  fechaFinReal?: Date | null
  terminada?: boolean
  costoPlanificado?: number | null
  costoEjecutado?: number | null
  responsable?: string | null
}

export interface ActualizarActividadDatos {
  orden?: number
  codigo?: string | null
  nombre?: string
  descripcion?: string | null
  fechaInicio?: Date | null
  fechaFin?: Date | null
  duracionDias?: number | null
  esHito?: boolean
  progreso?: number
  fechaInicioReal?: Date | null
  fechaFinReal?: Date | null
  terminada?: boolean
  costoPlanificado?: number | null
  costoEjecutado?: number | null
  responsable?: string | null
}

export interface CrearDependenciaDatos {
  predecesoraId: string
  sucesoraId: string
  tipo: TipoRelacion
  lagDias: number
}

// -------------------------------------------------------------------
// Repositorio
// -------------------------------------------------------------------

export const actividadCronogramaRepository = {
  /** Actividades VIVAS del objeto, en orden de fila, con sus dependencias. */
  async listarPorObjeto(objetoObraId: string): Promise<{
    actividades: ActividadCronogramaDTO[]
    dependencias: DependenciaActividadDTO[]
    importaciones: ImportacionCronogramaDTO[]
  }> {
    const actividades = await db.actividadCronograma.findMany({
      where: { objetoObraId, deletedAt: null },
      orderBy: [{ orden: 'asc' }, { createdAt: 'asc' }],
    })
    const ids = actividades.map((a) => a.id)
    const dependencias =
      ids.length === 0
        ? []
        : await db.dependenciaActividad.findMany({
            where: { OR: [{ predecesoraId: { in: ids } }, { sucesoraId: { in: ids } }] },
            orderBy: { createdAt: 'asc' },
          })
    const importaciones = await db.importacionCronograma.findMany({
      where: { objetoObraId },
      orderBy: { createdAt: 'desc' },
      take: 25,
    })
    return {
      actividades: actividades.map(mapActividad),
      dependencias: dependencias.map(mapDependencia),
      importaciones: importaciones.map((i) => ({
        id: i.id,
        origen: i.origen,
        nombreArchivo: i.nombreArchivo,
        totalFilas: i.totalFilas,
        filasImportadas: i.filasImportadas,
        advertencias: i.advertencias,
        createdAt: i.createdAt.toISOString(),
      })),
    }
  },

  /** Siguiente orden de fila del objeto (para inserts al final). */
  async siguienteOrden(objetoObraId: string): Promise<number> {
    const ultima = await db.actividadCronograma.findFirst({
      where: { objetoObraId, deletedAt: null },
      orderBy: [{ orden: 'desc' }],
      select: { orden: true },
    })
    return (ultima?.orden ?? -1) + 1
  },

  async obtenerPorId(id: string): Promise<ActividadCronogramaDTO | null> {
    const a = await db.actividadCronograma.findFirst({
      where: { id, deletedAt: null },
    })
    return a ? mapActividad(a) : null
  },

  /**
   * Plazo del objeto según su cronograma de ejecución (fechaInicio /
   * fechaFin del ObjetoObra) — para el VÍNCULO TOTAL de las
   * actividades con ese plazo (v1.28.2). Null si no hay plazo.
   */
  async obtenerPlazoObjeto(objetoObraId: string): Promise<{
    fechaInicio: Date | null
    fechaFin: Date | null
  }> {
    const o = await db.objetoObra.findUnique({
      where: { id: objetoObraId },
      select: { fechaInicio: true, fechaFin: true },
    })
    return { fechaInicio: o?.fechaInicio ?? null, fechaFin: o?.fechaFin ?? null }
  },

  /**
   * ENSANCHA el plazo del objeto [inicio, fin] para cubrir las fechas
   * de las actividades (v1.29.0): el nuevo plazo se puede extender
   * desde el propio cronograma de actividades. Solo toca fechaInicio
   * y fechaFin del objeto; SOLO amplia (nunca estrecha: conserva los
   * límites vigentes que ya cubran el rango pedido).
   */
  async extenderPlazoObjeto(
    objetoObraId: string,
    nuevoInicio: Date,
    nuevoFin: Date,
  ): Promise<{ fechaInicio: Date; fechaFin: Date }> {
    const o = await db.objetoObra.findUnique({
      where: { id: objetoObraId },
      select: { fechaInicio: true, fechaFin: true },
    })
    if (!o) throw new Error('Objeto de obra no encontrado')
    // Ensanchar sin estrechar: cada límite solo se mueve hacia afuera.
    const fechaInicio =
      o.fechaInicio && o.fechaInicio.getTime() < nuevoInicio.getTime()
        ? o.fechaInicio
        : nuevoInicio
    const fechaFin =
      o.fechaFin && o.fechaFin.getTime() > nuevoFin.getTime() ? o.fechaFin : nuevoFin
    await db.objetoObra.update({
      where: { id: objetoObraId },
      data: { fechaInicio, fechaFin },
    })
    return { fechaInicio, fechaFin }
  },

  async crear(datos: CrearActividadDatos): Promise<ActividadCronogramaDTO> {
    const orden = datos.orden ?? (await this.siguienteOrden(datos.objetoObraId))
    const a = await db.actividadCronograma.create({
      data: {
        objetoObraId: datos.objetoObraId,
        ejercicioId: datos.ejercicioId,
        usuarioId: datos.usuarioId,
        orden,
        codigo: datos.codigo ?? null,
        nombre: datos.nombre,
        descripcion: datos.descripcion ?? null,
        fechaInicio: datos.fechaInicio ?? null,
        fechaFin: datos.fechaFin ?? null,
        duracionDias: datos.esHito ? 0 : (datos.duracionDias ?? null),
        esHito: datos.esHito ?? false,
        progreso: datos.esHito ? 0 : Math.max(0, Math.min(100, datos.progreso ?? 0)),
        fechaInicioReal: datos.fechaInicioReal ?? null,
        fechaFinReal: datos.fechaFinReal ?? null,
        terminada: datos.terminada ?? false,
        costoPlanificado:
          datos.costoPlanificado !== undefined && datos.costoPlanificado !== null
            ? datos.costoPlanificado
            : null,
        costoEjecutado:
          datos.costoEjecutado !== undefined && datos.costoEjecutado !== null
            ? datos.costoEjecutado
            : null,
        responsable: datos.responsable ?? null,
      },
    })
    return mapActividad(a)
  },

  async actualizar(id: string, cambios: ActualizarActividadDatos): Promise<ActividadCronogramaDTO | null> {
    const datos: Record<string, unknown> = {}
    if (cambios.orden !== undefined) datos.orden = cambios.orden
    if (cambios.codigo !== undefined) datos.codigo = cambios.codigo
    if (cambios.nombre !== undefined) datos.nombre = cambios.nombre
    if (cambios.descripcion !== undefined) datos.descripcion = cambios.descripcion
    if (cambios.fechaInicio !== undefined) datos.fechaInicio = cambios.fechaInicio
    if (cambios.fechaFin !== undefined) datos.fechaFin = cambios.fechaFin
    if (cambios.duracionDias !== undefined) datos.duracionDias = cambios.duracionDias
    if (cambios.esHito !== undefined) datos.esHito = cambios.esHito
    if (cambios.progreso !== undefined) datos.progreso = Math.max(0, Math.min(100, cambios.progreso))
    if (cambios.fechaInicioReal !== undefined) datos.fechaInicioReal = cambios.fechaInicioReal
    if (cambios.fechaFinReal !== undefined) datos.fechaFinReal = cambios.fechaFinReal
    if (cambios.terminada !== undefined) {
      datos.terminada = cambios.terminada
      if (cambios.terminada) {
        // Al marcar terminada: 100% y fecha real (hoy del negocio
        // si el llamador no la trae).
        datos.progreso = 100
        if (cambios.fechaFinReal === undefined) datos.fechaFinReal = hoyNegocio()
      } else if (cambios.fechaFinReal === undefined) {
        // Al reabrir: se limpia la fecha real (misma convención que
        // el plazo por objeto).
        datos.fechaFinReal = null
      }
    }
    if (cambios.costoPlanificado !== undefined) datos.costoPlanificado = cambios.costoPlanificado
    if (cambios.costoEjecutado !== undefined) datos.costoEjecutado = cambios.costoEjecutado
    if (cambios.responsable !== undefined) datos.responsable = cambios.responsable

    const a = await db.actividadCronograma.update({ where: { id }, data: datos })
    return mapActividad(a)
  },

  /** Soft-delete: la actividad se archiva; sus dependencias se cortan. */
  async eliminar(id: string): Promise<void> {
    await db.dependenciaActividad.deleteMany({
      where: { OR: [{ predecesoraId: id }, { sucesoraId: id }] },
    })
    await db.actividadCronograma.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  },

  /**
   * IMPORTACIÓN MASIVA (Excel o imagen asistida): crea todas las
   * filas válidas en orden contiguo y deja registro de auditoría.
   * Transaccional: o entra todo, o no entra nada.
   */
  async importarEnLote(
    objetoObraId: string,
    ejercicioId: string,
    usuarioId: string,
    filas: CrearActividadDatos[],
    meta: { origen: 'EXCEL' | 'IMAGEN' | 'MANUAL'; nombreArchivo?: string | null; totalFilas: number; advertencias?: string | null },
  ): Promise<{ actividades: ActividadCronogramaDTO[]; importacionId: string }> {
    const ordenBase = await this.siguienteOrden(objetoObraId)
    const creadas = await db.$transaction(async (tx) => {
      const nuevas: ActividadFila[] = []
      for (let i = 0; i < filas.length; i++) {
        const f = filas[i] as CrearActividadDatos
        const a = await tx.actividadCronograma.create({
          data: {
            objetoObraId,
            ejercicioId,
            usuarioId,
            orden: ordenBase + i,
            codigo: f.codigo ?? null,
            nombre: f.nombre,
            descripcion: f.descripcion ?? null,
            fechaInicio: f.fechaInicio ?? null,
            fechaFin: f.fechaFin ?? null,
            duracionDias: f.esHito ? 0 : (f.duracionDias ?? null),
            esHito: f.esHito ?? false,
            progreso: f.esHito ? 0 : Math.max(0, Math.min(100, f.progreso ?? 0)),
            fechaInicioReal: f.fechaInicioReal ?? null,
            fechaFinReal: f.fechaFinReal ?? null,
            terminada: f.terminada ?? false,
            costoPlanificado: f.costoPlanificado ?? null,
            costoEjecutado: f.costoEjecutado ?? null,
            responsable: f.responsable ?? null,
          },
        })
        nuevas.push(a)
      }
      const imp = await tx.importacionCronograma.create({
        data: {
          objetoObraId,
          ejercicioId,
          usuarioId,
          origen: meta.origen,
          nombreArchivo: meta.nombreArchivo ?? null,
          totalFilas: meta.totalFilas,
          filasImportadas: filas.length,
          advertencias: meta.advertencias ?? null,
        },
      })
      return { nuevas, imp }
    })
    return {
      actividades: creadas.nuevas.map(mapActividad),
      importacionId: creadas.imp.id,
    }
  },

  // --- Dependencias (red CPM) ---

  /**
   * Crea (o actualiza, si ya existía el par) la dependencia
   * predecesora → sucesora. Valida que ambas actividades vivan en el
   * MISMO objeto y que no sea una autorreferencia.
   */
  async crearDependencia(datos: CrearDependenciaDatos): Promise<DependenciaActividadDTO> {
    if (datos.predecesoraId === datos.sucesoraId) {
      throw new Error('Una actividad no puede depender de sí misma')
    }
    const [pred, suc] = await Promise.all([
      db.actividadCronograma.findFirst({ where: { id: datos.predecesoraId, deletedAt: null } }),
      db.actividadCronograma.findFirst({ where: { id: datos.sucesoraId, deletedAt: null } }),
    ])
    if (!pred || !suc) throw new Error('Actividad no encontrada')
    if (pred.objetoObraId !== suc.objetoObraId) {
      throw new Error('Las actividades deben pertenecer al mismo objeto de obra')
    }
    const existente = await db.dependenciaActividad.findUnique({
      where: { predecesoraId_sucesoraId: { predecesoraId: datos.predecesoraId, sucesoraId: datos.sucesoraId } },
    })
    const d = existente
      ? await db.dependenciaActividad.update({
          where: { id: existente.id },
          data: { tipo: RELACION_HACIA_PRISMA[datos.tipo] as RelacionPrisma, lagDias: datos.lagDias },
        })
      : await db.dependenciaActividad.create({
          data: {
            predecesoraId: datos.predecesoraId,
            sucesoraId: datos.sucesoraId,
            tipo: RELACION_HACIA_PRISMA[datos.tipo] as RelacionPrisma,
            lagDias: datos.lagDias,
          },
        })
    return mapDependencia(d)
  },

  async eliminarDependencia(id: string): Promise<void> {
    await db.dependenciaActividad.delete({ where: { id } })
  },

  /** Todas las dependencias del objeto (para validar ciclos en la API). */
  async dependenciasDeObjeto(objetoObraId: string): Promise<DependenciaActividadDTO[]> {
    const acts = await db.actividadCronograma.findMany({
      where: { objetoObraId, deletedAt: null },
      select: { id: true },
    })
    const ids = acts.map((a) => a.id)
    if (ids.length === 0) return []
    const deps = await db.dependenciaActividad.findMany({
      where: { OR: [{ predecesoraId: { in: ids } }, { sucesoraId: { in: ids } }] },
    })
    return deps.map(mapDependencia)
  },
}
