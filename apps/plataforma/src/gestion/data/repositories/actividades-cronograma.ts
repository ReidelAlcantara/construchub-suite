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

import { db } from '@gestion/lib/db'
import { hoyNegocio, normalizarParosTecnicos, type ParoTecnico } from '@suite/modulo-construchub/domain/cronograma'
import {
  RELACION_DESDE_PRISMA,
  RELACION_HACIA_PRISMA,
  type EntradaLineaBase,
  type TipoRelacion,
} from '@suite/modulo-construchub/domain/cronograma-actividades'
import type { TipoRelacionActividad as RelacionPrisma } from '@/generated/prisma-gestion/client'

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
  // v1.41.0: sello «Última edición» (nombre + momento; null si nunca
  // se estampó — la UI cae al fallback del creador).
  nombreUltimaEdicion: string | null
  ultimaEdicionEn: string | null
  // v1.41.0: creador de la actividad (fallback del sello en filas
  // legadas: quien la registró + updatedAt).
  nombreResponsable: string | null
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

/** Línea base congelada del objeto (v1.31.0), con su snapshot parsedo. */
export interface LineaBaseCronogramaDTO {
  id: string
  nombre: string
  comentario: string | null
  cantidad: number
  plazoInicio: string | null
  plazoFin: string | null
  createdAt: string
  entradas: EntradaLineaBase[]
}

/** Un objeto de obra con TODO su cronograma (actividades VIVAS,
 *  dependencias, plazo y paros) — la entrada del radar de obra
 *  (v1.34.0). Fechas ISO "YYYY-MM-DD". */
export interface CronogramaDeObjetoDTO {
  objetoId: string
  nombre: string
  plazoInicio: string | null
  plazoFin: string | null
  paros: ParoTecnico[]
  actividades: ActividadCronogramaDTO[]
  dependencias: DependenciaActividadDTO[]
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
  // v1.41.0: sello (opcional — consultas sin include llegan undefined).
  ultimaEdicionUsuarioId?: string | null
  ultimaEdicionEn?: Date | null
  ultimaEdicionUsuario?: { nombre: string } | null
  usuario?: { nombre: string } | null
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
    nombreUltimaEdicion: p.ultimaEdicionUsuario?.nombre ?? null,
    ultimaEdicionEn: p.ultimaEdicionEn ? p.ultimaEdicionEn.toISOString() : null,
    nombreResponsable: p.usuario?.nombre ?? null,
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

/** Fila BD de LineaBaseCronograma → DTO con el snapshot parsedo. */
function mapLineaBase(p: {
  id: string
  nombre: string
  comentario: string | null
  cantidad: number
  plazoInicio: Date | null
  plazoFin: Date | null
  createdAt: Date
  snapshot: string
}): LineaBaseCronogramaDTO {
  let entradas: EntradaLineaBase[] = []
  try {
    const crudo = JSON.parse(p.snapshot) as unknown
    if (Array.isArray(crudo)) {
      entradas = crudo.map((e) => {
        const x = e as Record<string, unknown>
        return {
          actividadId: String(x.actividadId ?? ''),
          codigo: typeof x.codigo === 'string' ? x.codigo : null,
          nombre: String(x.nombre ?? ''),
          orden: typeof x.orden === 'number' ? x.orden : 0,
          fechaInicio: typeof x.fechaInicio === 'string' ? x.fechaInicio.slice(0, 10) : null,
          fechaFin: typeof x.fechaFin === 'string' ? x.fechaFin.slice(0, 10) : null,
          duracionDias: typeof x.duracionDias === 'number' ? x.duracionDias : null,
          esHito: x.esHito === true,
          costoPlanificado: typeof x.costoPlanificado === 'number' ? x.costoPlanificado : null,
        }
      })
    }
  } catch {
    entradas = [] // snapshot corrupto: base vacía (robustez)
  }
  return {
    id: p.id,
    nombre: p.nombre,
    comentario: p.comentario,
    cantidad: p.cantidad,
    plazoInicio: p.plazoInicio ? p.plazoInicio.toISOString().slice(0, 10) : null,
    plazoFin: p.plazoFin ? p.plazoFin.toISOString().slice(0, 10) : null,
    createdAt: p.createdAt.toISOString(),
    entradas,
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
// Sello «Última edición» (v1.41.0)
// -------------------------------------------------------------------

/** Include del sello y del creador en las consultas de actividades. */
const actividadSelloInclude = {
  // v1.41.0: último editor de la actividad (sello de la tabla).
  ultimaEdicionUsuario: { select: { nombre: true } },
  // Creador: fallback visual de filas legadas sin sello.
  usuario: { select: { nombre: true } },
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
      include: actividadSelloInclude,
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

  // --- Paros técnicos del objeto (v1.31.0) ---

  /** Paros técnicos registrados en el objeto (parseados del JSON). */
  async obtenerParosTecnicos(objetoObraId: string): Promise<ParoTecnico[]> {
    const o = await db.objetoObra.findUnique({
      where: { id: objetoObraId },
      select: { parosTecnicos: true },
    })
    if (!o?.parosTecnicos) return []
    try {
      const crudo = JSON.parse(o.parosTecnicos) as unknown
      return normalizarParosTecnicos(crudo).paros
    } catch {
      return [] // JSON corrupto: se trata como sin paros
    }
  },

  /** Guarda (reemplaza) la lista de paros técnicos del objeto. */
  async guardarParosTecnicos(objetoObraId: string, paros: ParoTecnico[]): Promise<ParoTecnico[]> {
    const limpios = normalizarParosTecnicos(paros)
    if (limpios.errores.length > 0) {
      throw new Error(limpios.errores.join(' · '))
    }
    await db.objetoObra.update({
      where: { id: objetoObraId },
      data: { parosTecnicos: JSON.stringify(limpios.paros) },
    })
    return limpios.paros
  },

  // --- Línea base del cronograma (v1.31.0) ---

  /** Líneas base del objeto en orden DESC (la primera es la vigente). */
  async listarLineasBase(objetoObraId: string): Promise<LineaBaseCronogramaDTO[]> {
    const filas = await db.lineaBaseCronograma.findMany({
      where: { objetoObraId },
      orderBy: { createdAt: 'desc' },
    })
    return filas.map(mapLineaBase)
  },

  /** La línea base VIGENTE (la más reciente) o null si nunca se congeló. */
  async obtenerLineaBaseVigente(objetoObraId: string): Promise<LineaBaseCronogramaDTO | null> {
    const filas = await this.listarLineasBase(objetoObraId)
    return filas[0] ?? null
  },

  /**
   * CONGELA la línea base desde las actividades VIVAS del objeto en
   * este instante (snapshot del lado del servidor, autoritativo) +
   * el plazo vigente. Devuelve la línea creada.
   */
  async crearLineaBase(
    objetoObraId: string,
    ejercicioId: string,
    usuarioId: string,
    comentario?: string | null,
  ): Promise<LineaBaseCronogramaDTO> {
    const [actividades, objeto] = await Promise.all([
      db.actividadCronograma.findMany({
        where: { objetoObraId, deletedAt: null },
        orderBy: [{ orden: 'asc' }, { createdAt: 'asc' }],
        include: actividadSelloInclude,
      }),
      db.objetoObra.findUnique({
        where: { id: objetoObraId },
        select: { fechaInicio: true, fechaFin: true },
      }),
    ])
    if (!objeto) throw new Error('Objeto de obra no encontrado')
    const entradas: EntradaLineaBase[] = actividades.map((a) => ({
      actividadId: a.id,
      codigo: a.codigo,
      nombre: a.nombre,
      orden: a.orden,
      fechaInicio: a.fechaInicio ? a.fechaInicio.toISOString().slice(0, 10) : null,
      fechaFin: a.fechaFin ? a.fechaFin.toISOString().slice(0, 10) : null,
      duracionDias: a.duracionDias,
      esHito: a.esHito,
      costoPlanificado: a.costoPlanificado ? a.costoPlanificado.toNumber() : null,
    }))
    const creada = await db.lineaBaseCronograma.create({
      data: {
        objetoObraId,
        nombre: 'Línea base',
        snapshot: JSON.stringify(entradas),
        cantidad: entradas.length,
        plazoInicio: objeto.fechaInicio,
        plazoFin: objeto.fechaFin,
        comentario: comentario?.trim() ? comentario.trim().slice(0, 300) : null,
        ejercicioId,
        usuarioId,
      },
    })
    return mapLineaBase(creada)
  },

  /** Elimina una línea base (acción deliberada, con confirmación). */
  async eliminarLineaBase(id: string): Promise<void> {
    await db.lineaBaseCronograma.delete({ where: { id } })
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
        // v1.41.0: el autor de la actividad es su primera edición.
        ultimaEdicionUsuarioId: datos.usuarioId,
        ultimaEdicionEn: new Date(),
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

  // -----------------------------------------------------------------
  // Sello «Última edición» (v1.41.0)
  // -----------------------------------------------------------------

  /** Estampa usuario+momento como última edición de UNA actividad. */
  async registrarUltimaEdicion(id: string, usuarioId: string): Promise<void> {
    await db.actividadCronograma
      .update({
        where: { id },
        data: {
          ultimaEdicionUsuarioId: usuarioId,
          ultimaEdicionEn: new Date(),
        },
      })
      .catch(() => {
        // Silencioso: el sello es informativo, jamás rompe la mutación.
      })
  },

  /** Estampa el sello en varias actividades de UNA vez (parte de
   *  avance, dependencias — evita N updates individuales). */
  async registrarUltimaEdicionLote(
    ids: string[],
    usuarioId: string,
  ): Promise<void> {
    if (ids.length === 0) return
    await db.actividadCronograma
      .updateMany({
        where: { id: { in: ids } },
        data: {
          ultimaEdicionUsuarioId: usuarioId,
          ultimaEdicionEn: new Date(),
        },
      })
      .catch(() => {
        // Silencioso: el sello es informativo, jamás rompe la mutación.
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
            // v1.41.0: quien importa es la primera edición de cada fila.
            ultimaEdicionUsuarioId: usuarioId,
            ultimaEdicionEn: new Date(),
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

  /**
   * PARTE DE AVANCE (v1.32.0): aplica en UNA transacción los cambios
   * de avance real de varias actividades (% físico, fechas reales,
   * terminada). Mismas semánticas que actualizar() por fila:
   *   - terminada: true  → progreso 100 y fechaFinReal (hoy del
   *     negocio si el llamador no la trae).
   *   - terminada: false → se limpia la fecha fin real.
   * Devuelve cuántas filas se actualizaron (las que existen y viven).
   */
  async actualizarAvanceEnLote(
    cambios: {
      id: string
      progreso?: number
      fechaInicioReal?: Date | null
      fechaFinReal?: Date | null
      terminada?: boolean
    }[],
  ): Promise<number> {
    if (cambios.length === 0) return 0
    const ids = cambios.map((c) => c.id)
    const vivas = new Set(
      (
        await db.actividadCronograma.findMany({
          where: { id: { in: ids }, deletedAt: null },
          select: { id: true },
        })
      ).map((a) => a.id),
    )
    const hoy = hoyNegocio()
    let aplicadas = 0
    await db.$transaction(async (tx) => {
      for (const c of cambios) {
        if (!vivas.has(c.id)) continue
        const datos: Record<string, unknown> = {}
        if (c.progreso !== undefined) datos.progreso = Math.max(0, Math.min(100, c.progreso))
        if (c.fechaInicioReal !== undefined) datos.fechaInicioReal = c.fechaInicioReal
        if (c.fechaFinReal !== undefined) datos.fechaFinReal = c.fechaFinReal
        if (c.terminada !== undefined) {
          datos.terminada = c.terminada
          if (c.terminada) {
            datos.progreso = 100
            if (c.fechaFinReal === undefined) datos.fechaFinReal = hoy
          } else if (c.fechaFinReal === undefined) {
            datos.fechaFinReal = null
          }
        }
        if (Object.keys(datos).length === 0) continue
        await tx.actividadCronograma.update({ where: { id: c.id }, data: datos })
        aplicadas++
      }
    })
    return aplicadas
  },

  /**
   * RADAR DE OBRA (v1.34.0): cronogramas de TODOS los objetos de la
   * obra en TRES consultas (objetos → actividades vivas →
   * dependencias), agrupados por objeto, con su plazo y sus paros
   * técnicos — la entrada exacta de consolidarCronogramas(). El
   * filtro por ejercicio es opcional (la API lo pasa para respetar
   * el aislamiento SEC-02 que ya validó).
   */
  async listarCronogramasDeObra(
    obraId: string,
    ejercicioId?: string,
  ): Promise<CronogramaDeObjetoDTO[]> {
    const objetos = await db.objetoObra.findMany({
      where: ejercicioId ? { obraId, ejercicioId } : { obraId },
      orderBy: [{ createdAt: 'asc' }],
      select: {
        id: true,
        nombre: true,
        fechaInicio: true,
        fechaFin: true,
        parosTecnicos: true,
      },
    })
    if (objetos.length === 0) return []

    const objetoIds = objetos.map((o) => o.id)
    const actividades = await db.actividadCronograma.findMany({
      where: { objetoObraId: { in: objetoIds }, deletedAt: null },
      orderBy: [{ orden: 'asc' }, { createdAt: 'asc' }],
      include: actividadSelloInclude,
    })
    const actividadIds = actividades.map((a) => a.id)
    const dependencias =
      actividadIds.length === 0
        ? []
        : await db.dependenciaActividad.findMany({
            where: {
              OR: [{ predecesoraId: { in: actividadIds } }, { sucesoraId: { in: actividadIds } }],
            },
            orderBy: { createdAt: 'asc' },
          })

    const porObjeto = new Map<string, { actividades: ActividadCronogramaDTO[]; dependencias: DependenciaActividadDTO[] }>()
    for (const id of objetoIds) porObjeto.set(id, { actividades: [], dependencias: [] })
    const objetoDeActividad = new Map<string, string>()
    for (const a of actividades) {
      porObjeto.get(a.objetoObraId)?.actividades.push(mapActividad(a))
      objetoDeActividad.set(a.id, a.objetoObraId)
    }
    // La dependencia vive entre dos actividades del MISMO objeto; se
    // agrupa por la predecesora (misma convención que listarPorObjeto).
    for (const d of dependencias) {
      const objetoId = objetoDeActividad.get(d.predecesoraId)
      if (objetoId) porObjeto.get(objetoId)?.dependencias.push(mapDependencia(d))
    }

    // Paros técnicos: JSON crudo → normalizado (robusto ante corrupción).
    const parosDe = (crudo: string | null): ParoTecnico[] => {
      if (!crudo) return []
      try {
        return normalizarParosTecnicos(JSON.parse(crudo)).paros
      } catch {
        return []
      }
    }

    return objetos.map((o) => ({
      objetoId: o.id,
      nombre: o.nombre,
      plazoInicio: o.fechaInicio ? o.fechaInicio.toISOString().slice(0, 10) : null,
      plazoFin: o.fechaFin ? o.fechaFin.toISOString().slice(0, 10) : null,
      paros: parosDe(o.parosTecnicos),
      actividades: porObjeto.get(o.id)?.actividades ?? [],
      dependencias: porObjeto.get(o.id)?.dependencias ?? [],
    }))
  },
}
