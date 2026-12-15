// ===================================================================
// CAPA DE DATOS - Repositorio de Facturas de Servicios
// ===================================================================

import { db } from '@gestion/lib/db'
import type { Decimal } from '@prisma/client/runtime/client'
import type {
  FacturaServicio,
  FacturaServicioConRelaciones,
  CategoriaFacturaServicio,
  EstadoDocumento,
} from '@suite/modulo-construchub/domain/types'

function mapFactura(p: {
  id: string
  categoria: string
  numeroFactura: string
  fecha: Date
  monto: Decimal
  observaciones: string | null
  servicioId: string | null
  estado: string
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}): FacturaServicio {
  return {
    id: p.id,
    categoria: p.categoria as CategoriaFacturaServicio,
    numeroFactura: p.numeroFactura,
    fecha: p.fecha,
    monto: Number(p.monto),
    observaciones: p.observaciones,
    servicioId: p.servicioId,
    estado: p.estado as EstadoDocumento,
    ejercicioId: p.ejercicioId,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

const include = {
  servicio: { select: { id: true, nombre: true } },
  usuario: { select: { id: true, nombre: true } },
}

export const facturaServicioRepository = {
  async listar(ejercicioId: string, categoria?: CategoriaFacturaServicio): Promise<FacturaServicioConRelaciones[]> {
    const where: Record<string, unknown> = { ejercicioId }
    if (categoria) where.categoria = categoria
    const items = await db.facturaServicio.findMany({
      where,
      orderBy: { fecha: 'desc' },
      include,
    })
    return items.map((p) => {
      const base = mapFactura(p)
      return {
        ...base,
        servicio: p.servicio,
        usuario: p.usuario,
        nombreResponsable: p.usuario.nombre,
      }
    })
  },

  async obtenerPorId(id: string): Promise<FacturaServicioConRelaciones | null> {
    const item = await db.facturaServicio.findUnique({
      where: { id },
      include,
    })
    if (!item) return null
    const base = mapFactura(item)
    return {
      ...base,
      servicio: item.servicio,
      usuario: item.usuario,
      nombreResponsable: item.usuario.nombre,
    }
  },

  async crear(input: {
    categoria: CategoriaFacturaServicio
    numeroFactura: string
    fecha: Date
    monto: number
    observaciones?: string | null
    servicioId?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<FacturaServicio> {
    const nuevo = await db.facturaServicio.create({ data: input })
    return mapFactura(nuevo)
  },

  async actualizar(
    id: string,
    input: Partial<{
      categoria: CategoriaFacturaServicio
      numeroFactura: string
      fecha: Date
      monto: number
      observaciones: string | null
      servicioId: string | null
      estado: EstadoDocumento
    }>,
  ): Promise<FacturaServicio> {
    const actualizado = await db.facturaServicio.update({
      where: { id },
      data: input,
    })
    return mapFactura(actualizado)
  },

  async eliminar(id: string): Promise<void> {
    await db.facturaServicio.delete({ where: { id } })
  },
}
