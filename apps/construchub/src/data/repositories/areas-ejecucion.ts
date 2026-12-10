// ===================================================================
// CAPA DE DATOS - Repositorio de Áreas de Ejecución
// ===================================================================
// Gestiona la estructura jerárquica de áreas/sub-áreas dentro de un
// objeto de obra, junto con las cantidades por tipo de trabajo
// asociadas a cada área.
//
// Estructura:
//   Objeto → Área → Sub-área → Cantidades por tipo de trabajo
//
// Operaciones:
//   - listarPorObjeto(id): árbol jerárquico completo de un objeto
//   - crearArea / actualizarArea / eliminarArea
//   - crearCantidad / actualizarCantidad / eliminarCantidad
//   - resumenPorObjeto(id): totales agregados por tipo de trabajo
// ===================================================================

import { db } from '@/lib/db'
import type { Decimal } from '@prisma/client/runtime/library'

export interface AreaCantidadDTO {
  id: string
  areaId: string
  tipoTrabajo: string
  unidad: string
  cantidad: number
  especialidad: string | null
  partidaCodigo: string | null
  precioUnit: number | null
  valorTotal: number | null
  observaciones: string | null
  orden: number
  createdAt: string
  updatedAt: string
}

export interface AreaEjecucionDTO {
  id: string
  objetoObraId: string
  padreId: string | null
  nombre: string
  tipo: string // 'AREA' | 'SUBAREA'
  nivel: number
  orden: number
  descripcion: string | null
  ejercicioId: string
  usuarioId: string
  createdAt: string
  updatedAt: string
  hijos: AreaEjecucionDTO[]
  cantidades: AreaCantidadDTO[]
  /** Calculado: suma de valorTotal de cantidades propias + hijos. */
  valorPropio: number
  valorAcumulado: number
}

function mapCantidad(p: {
  id: string
  areaId: string
  tipoTrabajo: string
  unidad: string
  cantidad: Decimal
  especialidad: string | null
  partidaCodigo: string | null
  precioUnit: Decimal | null
  valorTotal: Decimal | null
  observaciones: string | null
  orden: number
  createdAt: Date
  updatedAt: Date
}): AreaCantidadDTO {
  return {
    id: p.id,
    areaId: p.areaId,
    tipoTrabajo: p.tipoTrabajo,
    unidad: p.unidad,
    cantidad: Number(p.cantidad),
    especialidad: p.especialidad,
    partidaCodigo: p.partidaCodigo,
    precioUnit: p.precioUnit ? Number(p.precioUnit) : null,
    valorTotal: p.valorTotal ? Number(p.valorTotal) : null,
    observaciones: p.observaciones,
    orden: p.orden,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }
}

function mapArea(p: {
  id: string
  objetoObraId: string
  padreId: string | null
  nombre: string
  tipo: string
  nivel: number
  orden: number
  descripcion: string | null
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
  hijos?: any[]
  cantidades?: {
    id: string
    areaId: string
    tipoTrabajo: string
    unidad: string
    cantidad: Decimal
    especialidad: string | null
    partidaCodigo: string | null
    precioUnit: Decimal | null
    valorTotal: Decimal | null
    observaciones: string | null
    orden: number
    createdAt: Date
    updatedAt: Date
  }[]
}): AreaEjecucionDTO {
  const hijos = (p.hijos ?? []).map((h) => mapArea(h))
  const cantidades = (p.cantidades ?? []).map(mapCantidad)
  const valorPropio = cantidades.reduce(
    (sum, c) => sum + (c.valorTotal ?? 0),
    0,
  )
  const valorAcumulado =
    valorPropio +
    hijos.reduce((sum, h) => sum + h.valorAcumulado, 0)
  return {
    id: p.id,
    objetoObraId: p.objetoObraId,
    padreId: p.padreId,
    nombre: p.nombre,
    tipo: p.tipo,
    nivel: p.nivel,
    orden: p.orden,
    descripcion: p.descripcion,
    ejercicioId: p.ejercicioId,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    hijos,
    cantidades,
    valorPropio,
    valorAcumulado,
  }
}

// Include recursiva para traer el árbol completo (hasta 4 niveles)
const ORDEN_ASC = { orden: 'asc' as const }
const areaInclude = {
  include: {
    hijos: {
      include: {
        hijos: {
          include: {
            hijos: {
              include: {
                hijos: true,
                cantidades: { orderBy: ORDEN_ASC },
              },
            },
            cantidades: { orderBy: ORDEN_ASC },
          },
        },
        cantidades: { orderBy: ORDEN_ASC },
      },
    },
    cantidades: { orderBy: ORDEN_ASC },
  },
}

// ===================================================================
// Repositorio principal
// ===================================================================

export const areaEjecucionRepository = {
  async listarPorObjeto(objetoObraId: string): Promise<AreaEjecucionDTO[]> {
    // Solo traer áreas raíz (padreId = null); los hijos vienen anidados
    const areas = await db.areaEjecucion.findMany({
      where: { objetoObraId, padreId: null },
      orderBy: { orden: 'asc' },
      include: areaInclude.include,
    })
    return areas.map((a) => mapArea(a as any))
  },

  async crearArea(input: {
    objetoObraId: string
    padreId?: string | null
    nombre: string
    tipo?: string
    descripcion?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<AreaEjecucionDTO> {
    let nivel = 0
    let tipo = input.tipo ?? 'AREA'
    let orden = 0
    if (input.padreId) {
      const padre = await db.areaEjecucion.findUnique({
        where: { id: input.padreId },
      })
      if (padre) {
        nivel = padre.nivel + 1
        tipo = nivel >= 1 ? 'SUBAREA' : 'AREA'
        // Calcular siguiente orden entre hermanos
        const countHermanos = await db.areaEjecucion.count({
          where: { padreId: input.padreId },
        })
        orden = countHermanos
      }
    } else {
      // Es raíz: calcular siguiente orden entre raíces
      const countRaices = await db.areaEjecucion.count({
        where: { objetoObraId: input.objetoObraId, padreId: null },
      })
      orden = countRaices
    }
    const nuevo = await db.areaEjecucion.create({
      data: {
        objetoObraId: input.objetoObraId,
        padreId: input.padreId ?? null,
        nombre: input.nombre,
        tipo,
        nivel,
        orden,
        descripcion: input.descripcion ?? null,
        ejercicioId: input.ejercicioId,
        usuarioId: input.usuarioId,
      },
      include: {
        hijos: true,
        cantidades: true,
      },
    })
    return mapArea(nuevo as any)
  },

  async actualizarArea(
    id: string,
    input: Partial<{
      nombre: string
      descripcion: string | null
      orden: number
    }>,
  ): Promise<AreaEjecucionDTO> {
    const actualizado = await db.areaEjecucion.update({
      where: { id },
      data: input,
      include: {
        hijos: true,
        cantidades: true,
      },
    })
    return mapArea(actualizado as any)
  },

  async eliminarArea(id: string): Promise<void> {
    // Cascade elimina hijos y cantidades automáticamente
    await db.areaEjecucion.delete({ where: { id } })
  },

  // === Cantidades por tipo de trabajo ===

  async crearCantidad(input: {
    areaId: string
    tipoTrabajo: string
    unidad: string
    cantidad: number
    especialidad?: string | null
    partidaCodigo?: string | null
    precioUnit?: number | null
    observaciones?: string | null
    orden?: number
  }): Promise<AreaCantidadDTO> {
    const valorTotal =
      input.precioUnit !== null && input.precioUnit !== undefined
        ? Number((input.cantidad * input.precioUnit).toFixed(2))
        : null
    // Calcular siguiente orden
    const countExistentes = await db.areaCantidad.count({
      where: { areaId: input.areaId },
    })
    const nuevo = await db.areaCantidad.create({
      data: {
        areaId: input.areaId,
        tipoTrabajo: input.tipoTrabajo,
        unidad: input.unidad,
        cantidad: input.cantidad,
        especialidad: input.especialidad ?? null,
        partidaCodigo: input.partidaCodigo ?? null,
        precioUnit: input.precioUnit ?? null,
        valorTotal,
        observaciones: input.observaciones ?? null,
        orden: input.orden ?? countExistentes,
      },
    })
    return mapCantidad(nuevo)
  },

  async actualizarCantidad(
    id: string,
    input: Partial<{
      tipoTrabajo: string
      unidad: string
      cantidad: number
      especialidad: string | null
      partidaCodigo: string | null
      precioUnit: number | null
      observaciones: string | null
      orden: number
    }>,
  ): Promise<AreaCantidadDTO> {
    const data: Record<string, unknown> = { ...input }
    if (input.cantidad !== undefined || input.precioUnit !== undefined) {
      const actual = await db.areaCantidad.findUnique({ where: { id } })
      if (actual) {
        const cantidad = input.cantidad ?? Number(actual.cantidad)
        const precioUnit =
          input.precioUnit !== undefined
            ? input.precioUnit
            : actual.precioUnit
              ? Number(actual.precioUnit)
              : null
        data.valorTotal =
          precioUnit !== null
            ? Number((cantidad * precioUnit).toFixed(2))
            : null
      }
    }
    const actualizado = await db.areaCantidad.update({
      where: { id },
      data,
    })
    return mapCantidad(actualizado)
  },

  async eliminarCantidad(id: string): Promise<void> {
    await db.areaCantidad.delete({ where: { id } })
  },

  // === Resumen agregado por tipo de trabajo ===

  async resumenPorObjeto(
    objetoObraId: string,
  ): Promise<
    {
      tipoTrabajo: string
      unidad: string
      totalCantidad: number
      totalValor: number
      especialidad: string | null
    }[]
  > {
    // Traer todas las áreas (raíz + descendientes) del objeto
    const areas = await db.areaEjecucion.findMany({
      where: { objetoObraId },
      select: { id: true },
    })
    const areaIds = areas.map((a) => a.id)
    if (areaIds.length === 0) return []
    const cantidades = await db.areaCantidad.findMany({
      where: { areaId: { in: areaIds } },
      select: {
        tipoTrabajo: true,
        unidad: true,
        cantidad: true,
        valorTotal: true,
        especialidad: true,
      },
    })
    // Agrupar por (tipoTrabajo, unidad, especialidad)
    const grupos = new Map<
      string,
      {
        tipoTrabajo: string
        unidad: string
        especialidad: string | null
        totalCantidad: number
        totalValor: number
      }
    >()
    for (const c of cantidades) {
      const key = `${c.tipoTrabajo}|${c.unidad}|${c.especialidad ?? ''}`
      const existente = grupos.get(key)
      if (existente) {
        existente.totalCantidad += Number(c.cantidad)
        existente.totalValor += c.valorTotal ? Number(c.valorTotal) : 0
      } else {
        grupos.set(key, {
          tipoTrabajo: c.tipoTrabajo,
          unidad: c.unidad,
          especialidad: c.especialidad,
          totalCantidad: Number(c.cantidad),
          totalValor: c.valorTotal ? Number(c.valorTotal) : 0,
        })
      }
    }
    return Array.from(grupos.values()).sort((a, b) =>
      a.tipoTrabajo.localeCompare(b.tipoTrabajo),
    )
  },
}
