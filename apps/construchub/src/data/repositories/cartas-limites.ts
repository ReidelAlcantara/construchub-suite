// ===================================================================
// CAPA DE DATOS - Repositorio de Cartas Límites por Especialidad
// ===================================================================
// Gestiona las cartas límites asociadas a un objeto de obra.
// Una carta límite agrupa partidas (ítems) por especialidad, con
// base en la normativa cubana NC 1134:2012 y Resolución 153/2025.
//
// Operaciones:
//   - listarPorObjeto(id): cartas + ítems de un objeto
//   - obtenerPorId(id): una carta con sus ítems
//   - crear(input): crea una carta vacía por especialidad
//   - actualizar(id, input): actualiza datos de la carta
//   - eliminar(id): elimina carta + ítems en cascada
//   - crearItem / actualizarItem / eliminarItem / reordenarItems
// ===================================================================

import { db } from '@/lib/db'
import type { Decimal } from '@prisma/client/runtime/library'

export type EspecialidadCartaLimite =
  | 'ARQUITECTURA'
  | 'ESTRUCTURAL'
  | 'ELECTRICA'
  | 'HIDROSANITARIA'
  | 'CLIMATIZACION'
  | 'VENTILACION'
  | 'COMUNICACIONES'
  | 'GAS'
  | 'URBANISMO'
  | 'ESPECIAL'

export interface CartaLimiteItemDTO {
  id: string
  codigo: string
  descripcion: string
  unidad: string
  cantidad: number
  precioUnit: number
  valorTotal: number
  orden: number
  observaciones: string | null
}

export interface CartaLimiteDTO {
  id: string
  objetoObraId: string
  especialidad: EspecialidadCartaLimite
  codigo: string
  titulo: string
  normaReferencia: string
  valorTotal: number | null
  moneda: string
  fechaEmision: string | null
  elaboradoPor: string | null
  aprobadoPor: string | null
  estado: string
  observaciones: string | null
  ejercicioId: string
  usuarioId: string
  createdAt: string
  updatedAt: string
  items: CartaLimiteItemDTO[]
  valorTotalCalculado: number
}

function mapItem(p: {
  id: string
  codigo: string
  descripcion: string
  unidad: string
  cantidad: Decimal
  precioUnit: Decimal
  valorTotal: Decimal
  orden: number
  observaciones: string | null
}): CartaLimiteItemDTO {
  return {
    id: p.id,
    codigo: p.codigo,
    descripcion: p.descripcion,
    unidad: p.unidad,
    cantidad: Number(p.cantidad),
    precioUnit: Number(p.precioUnit),
    valorTotal: Number(p.valorTotal),
    orden: p.orden,
    observaciones: p.observaciones,
  }
}

function mapCarta(p: {
  id: string
  objetoObraId: string
  especialidad: string
  codigo: string
  titulo: string
  normaReferencia: string
  valorTotal: Decimal | null
  moneda: string
  fechaEmision: Date | null
  elaboradoPor: string | null
  aprobadoPor: string | null
  estado: string
  observaciones: string | null
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
  items?: {
    id: string
    codigo: string
    descripcion: string
    unidad: string
    cantidad: Decimal
    precioUnit: Decimal
    valorTotal: Decimal
    orden: number
    observaciones: string | null
  }[]
}): CartaLimiteDTO {
  const items = (p.items ?? []).map(mapItem)
  const valorTotalCalculado = items.reduce((sum, it) => sum + it.valorTotal, 0)
  return {
    id: p.id,
    objetoObraId: p.objetoObraId,
    especialidad: p.especialidad as EspecialidadCartaLimite,
    codigo: p.codigo,
    titulo: p.titulo,
    normaReferencia: p.normaReferencia,
    valorTotal: p.valorTotal ? Number(p.valorTotal) : null,
    moneda: p.moneda,
    fechaEmision: p.fechaEmision ? p.fechaEmision.toISOString() : null,
    elaboradoPor: p.elaboradoPor,
    aprobadoPor: p.aprobadoPor,
    estado: p.estado,
    observaciones: p.observaciones,
    ejercicioId: p.ejercicioId,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    items,
    valorTotalCalculado,
  }
}

const itemInclude = {
  items: {
    orderBy: { orden: 'asc' as const },
  },
}

// ===================================================================
// Repositorio principal
// ===================================================================

export const cartaLimiteRepository = {
  async listarPorObjeto(objetoObraId: string): Promise<CartaLimiteDTO[]> {
    const cartas = await db.cartaLimite.findMany({
      where: { objetoObraId },
      orderBy: [{ especialidad: 'asc' }],
      include: itemInclude,
    })
    return cartas.map(mapCarta)
  },

  async obtenerPorId(id: string): Promise<CartaLimiteDTO | null> {
    const carta = await db.cartaLimite.findUnique({
      where: { id },
      include: itemInclude,
    })
    return carta ? mapCarta(carta) : null
  },

  async crear(input: {
    objetoObraId: string
    especialidad: EspecialidadCartaLimite
    codigo: string
    titulo: string
    normaReferencia?: string
    moneda?: string
    fechaEmision?: Date | null
    elaboradoPor?: string | null
    aprobadoPor?: string | null
    estado?: string
    observaciones?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<CartaLimiteDTO> {
    const nuevo = await db.cartaLimite.create({
      data: {
        objetoObraId: input.objetoObraId,
        especialidad: input.especialidad,
        codigo: input.codigo,
        titulo: input.titulo,
        normaReferencia: input.normaReferencia ?? 'NC 1134:2012',
        moneda: input.moneda ?? 'CUP',
        fechaEmision: input.fechaEmision ?? null,
        elaboradoPor: input.elaboradoPor ?? null,
        aprobadoPor: input.aprobadoPor ?? null,
        estado: input.estado ?? 'BORRADOR',
        observaciones: input.observaciones ?? null,
        ejercicioId: input.ejercicioId,
        usuarioId: input.usuarioId,
      },
      include: itemInclude,
    })
    return mapCarta(nuevo)
  },

  async actualizar(
    id: string,
    input: Partial<{
      codigo: string
      titulo: string
      normaReferencia: string
      moneda: string
      fechaEmision: Date | null
      elaboradoPor: string | null
      aprobadoPor: string | null
      estado: string
      observaciones: string | null
    }>,
  ): Promise<CartaLimiteDTO> {
    // Recalcular valorTotal cacheado al actualizar
    const actualizado = await db.cartaLimite.update({
      where: { id },
      data: input,
      include: itemInclude,
    })
    // Recalcular valorTotal
    const valorTotalCalculado = actualizado.items.reduce(
      (sum, it) => sum + Number(it.valorTotal),
      0,
    )
    const conCache = await db.cartaLimite.update({
      where: { id },
      data: { valorTotal: valorTotalCalculado },
      include: itemInclude,
    })
    return mapCarta(conCache)
  },

  async eliminar(id: string): Promise<void> {
    await db.cartaLimite.delete({ where: { id } })
  },

  // === Operaciones sobre ítems ===

  async crearItem(input: {
    cartaLimiteId: string
    codigo: string
    descripcion: string
    unidad: string
    cantidad: number
    precioUnit: number
    orden?: number
    observaciones?: string | null
  }): Promise<CartaLimiteItemDTO> {
    const valorTotal = Number(
      (input.cantidad * input.precioUnit).toFixed(2),
    )
    const nuevo = await db.cartaLimiteItem.create({
      data: {
        cartaLimiteId: input.cartaLimiteId,
        codigo: input.codigo,
        descripcion: input.descripcion,
        unidad: input.unidad,
        cantidad: input.cantidad,
        precioUnit: input.precioUnit,
        valorTotal,
        orden: input.orden ?? 0,
        observaciones: input.observaciones ?? null,
      },
    })
    await this.recalcularValorTotal(input.cartaLimiteId)
    return mapItem(nuevo)
  },

  async actualizarItem(
    id: string,
    input: Partial<{
      codigo: string
      descripcion: string
      unidad: string
      cantidad: number
      precioUnit: number
      orden: number
      observaciones: string | null
    }>,
  ): Promise<CartaLimiteItemDTO> {
    // Si cambia cantidad o precio, recalcular valorTotal
    const data: Record<string, unknown> = { ...input }
    if (input.cantidad !== undefined || input.precioUnit !== undefined) {
      const actual = await db.cartaLimiteItem.findUnique({ where: { id } })
      if (actual) {
        const cantidad = input.cantidad ?? Number(actual.cantidad)
        const precioUnit = input.precioUnit ?? Number(actual.precioUnit)
        data.valorTotal = Number((cantidad * precioUnit).toFixed(2))
      }
    }
    const actualizado = await db.cartaLimiteItem.update({
      where: { id },
      data,
    })
    // Recalcular valorTotal de la carta
    await this.recalcularValorTotal(actualizado.cartaLimiteId)
    return mapItem(actualizado)
  },

  async eliminarItem(id: string): Promise<void> {
    const item = await db.cartaLimiteItem.findUnique({ where: { id } })
    if (!item) return
    await db.cartaLimiteItem.delete({ where: { id } })
    await this.recalcularValorTotal(item.cartaLimiteId)
  },

  async recalcularValorTotal(cartaLimiteId: string): Promise<void> {
    const items = await db.cartaLimiteItem.findMany({
      where: { cartaLimiteId },
      select: { valorTotal: true },
    })
    const total = items.reduce((sum, it) => sum + Number(it.valorTotal), 0)
    await db.cartaLimite.update({
      where: { id: cartaLimiteId },
      data: { valorTotal: total },
    })
  },
}
