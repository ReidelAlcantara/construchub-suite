// ===================================================================
// FD-4/FD-3/FD-11 · LECTURA DEL PRECONS OFICIAL (F-E.2)
// ===================================================================
// «Los renglones oficiales rellenan PresupuestoObra/ModeloPrecons3 sin
// digitar precios (FD-4) y validan los precios de presupuestos
// importados contra el renglón oficial (FD-3)» — y FD-11 recalculará
// a precios de otra VersionBase.
//
// Lectura DIRECTA de la base consolidada por el cliente Prisma del
// shell: los modelos Renglon/VersionBase resuelven por las vistas de
// public sobre el esquema precons (16 847 renglones). Si la base no
// tiene el catálogo PRECONS (E2E/local), las funciones devuelven
// null y las rutas responden { disponible: false } — nada revienta.
// ===================================================================

import { obtenerPrisma } from '@/lib/db'

/** Un renglón oficial tal como lo consumen los flujos F-E. */
export interface RenglonOficial {
  codigo: string
  descripcion: string
  unidad: string | null
  total: number | null
  sinMat: number | null
  mat: number | null
  mo: number | null
  eq: number | null
  versionBase: number
}

/** Precio oficial puntual (para FD-3: validación de precios). */
export interface PrecioOficial {
  codigo: string
  descripcion: string
  unidad: string | null
  precio: number
  /** Componente de mano de obra del renglón oficial (FD-3b: comparativa MO) */
  mo: number | null
  versionBase: number
}

/** ¿La base tiene el catálogo PRECONS (tablas/vistas del esquema)? */
export async function preconsDisponible(): Promise<boolean> {
  try {
    await obtenerPrisma().versionBase.count()
    return true
  } catch {
    return false
  }
}

/** La versión base vigente (la mayor registrada). */
export async function versionBaseVigente(): Promise<number | null> {
  try {
    const maxima = await obtenerPrisma().versionBase.findFirst({
      orderBy: { version: 'desc' },
      select: { version: true },
    })
    return maxima?.version ?? null
  } catch {
    return null
  }
}

/** Versiones registradas (FD-11: selector de escenarios). */
export async function versionesBase(): Promise<
  { version: number; fecha: string; descripcion: string }[]
> {
  try {
    const filas = await obtenerPrisma().versionBase.findMany({
      orderBy: { version: 'desc' },
      select: { version: true, fecha: true, descripcion: true },
    })
    return filas.map((v) => ({
      version: v.version,
      fecha: v.fecha.toISOString(),
      descripcion: v.descripcion,
    }))
  } catch {
    return []
  }
}

/**
 * Búsqueda de renglones oficiales (FD-4): numérica por prefijo de
 * código o textual en la descripción (case-insensitive), el orden
 * natural del listado oficial.
 */
export async function buscarRenglonesOficiales(
  consulta: string,
  limite = 40,
): Promise<RenglonOficial[] | null> {
  const q = consulta.trim()
  if (!q) return []
  try {
    const esNumerico = /^\d+$/.test(q)
    const filas = await obtenerPrisma().renglon.findMany({
      where: esNumerico
        ? {
            OR: [
              { codigo: { startsWith: q } },
              { descripcion: { contains: q, mode: 'insensitive' } },
            ],
          }
        : { descripcion: { contains: q, mode: 'insensitive' } },
      orderBy: { codigo: 'asc' },
      take: limite,
    })
    return filas.map(mapear)
  } catch {
    return null
  }
}

/** Un renglón por código exacto (el que captura FD-4 al añadir). */
export async function renglonPorCodigo(codigo: string): Promise<RenglonOficial | null> {
  try {
    const fila = await obtenerPrisma().renglon.findUnique({ where: { codigo } })
    return fila ? mapear(fila) : null
  } catch {
    return null
  }
}

/**
 * Precios oficiales por lote de códigos (FD-3): la validación de
 * «precio modificado» compara el precio importado contra el oficial
 * vigente de cada código.
 */
export async function preciosOficiales(codigos: string[]): Promise<PrecioOficial[]> {
  const limpios = [...new Set(codigos.map((c) => c.trim()).filter(Boolean))]
  if (limpios.length === 0) return []
  try {
    const filas = await obtenerPrisma().renglon.findMany({
      where: { codigo: { in: limpios } },
      select: {
        codigo: true,
        descripcion: true,
        unidad: true,
        total: true,
        mo: true,
        versionBase: true,
      },
    })
    return filas.map((f) => ({
      codigo: f.codigo,
      descripcion: f.descripcion,
      unidad: f.unidad,
      precio: f.total === null ? 0 : Number(f.total),
      mo: f.mo === null ? null : Number(f.mo),
      versionBase: f.versionBase,
    }))
  } catch {
    return []
  }
}

/** ¿Existe desviación (precio modificado) entre importado y oficial? */
export function esPrecioModificado(
  importado: number,
  oficial: number,
  tolerancia = 0.01,
): boolean {
  return Math.abs(importado - oficial) > tolerancia
}

function mapear(f: {
  codigo: string
  descripcion: string
  unidad: string | null
  total: unknown
  sinMat: unknown
  mat: unknown
  mo: unknown
  eq: unknown
  versionBase: number
}): RenglonOficial {
  return {
    codigo: f.codigo,
    descripcion: f.descripcion,
    unidad: f.unidad,
    total: f.total === null ? null : Number(f.total),
    sinMat: f.sinMat === null ? null : Number(f.sinMat),
    mat: f.mat === null ? null : Number(f.mat),
    mo: f.mo === null ? null : Number(f.mo),
    eq: f.eq === null ? null : Number(f.eq),
    versionBase: f.versionBase,
  }
}
