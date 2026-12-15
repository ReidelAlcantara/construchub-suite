// ===================================================================
// CAPA DE DATOS - Repositorios del Módulo Presupuestos
// ===================================================================

import { db } from '@gestion/lib/db'
import type { Prisma } from '@/generated/prisma-gestion/client'
import type { Decimal } from '@prisma/client/runtime/client'
import type {
  PresupuestoObra,
  PresupuestoObraConRelaciones,
  CertificacionObra,
  CertificacionObraConRelaciones,
  EstadoDocumento,
} from '@suite/modulo-construchub/domain/types'
import { calcularValoresFinancieros } from '@suite/modulo-construchub/domain/finanzas'

// -------------------------------------------------------------------
// Constantes
// -------------------------------------------------------------------

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

// -------------------------------------------------------------------
// Mapeadores
// -------------------------------------------------------------------

function mapPresupuesto(p: {
  id: string
  observaciones: string | null
  obraId: string
  objetoObraId: string
  constructorId: string | null
  numeroContrato: string | null
  valorContratoInicial: Decimal | null
  suplemento1: Decimal | null
  suplemento2: Decimal | null
  suplemento3: Decimal | null
  suplemento4: Decimal | null
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  estado: string
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}): PresupuestoObra {
  return {
    id: p.id,
    observaciones: p.observaciones,
    obraId: p.obraId,
    objetoObraId: p.objetoObraId,
    constructorId: p.constructorId,
    numeroContrato: p.numeroContrato,
    valorContratoInicial: p.valorContratoInicial ? Number(p.valorContratoInicial) : null,
    suplemento1: p.suplemento1 ? Number(p.suplemento1) : null,
    suplemento2: p.suplemento2 ? Number(p.suplemento2) : null,
    suplemento3: p.suplemento3 ? Number(p.suplemento3) : null,
    suplemento4: p.suplemento4 ? Number(p.suplemento4) : null,
    elaboradoPorId: p.elaboradoPorId,
    aprobadoPorId: p.aprobadoPorId,
    estado: p.estado as EstadoDocumento,
    ejercicioId: p.ejercicioId,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

function mapCertificacion(p: {
  id: string
  fecha: Date
  mes: string
  observaciones: string | null
  obraId: string
  objetoObraId: string
  presupuestoId: string | null
  constructorId: string | null
  numeroContrato: string | null
  numeroFactura: string | null
  valorCertificado: Decimal
  descuentoMateriales: Decimal
  factor: Decimal | null
  pagada: boolean
  fechaPago: Date | null
  mesPago: string | null
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  estado: string
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
  // v1.40.0: sello de última edición (puede faltar en mocks antiguos).
  ultimaEdicionUsuarioId?: string | null
  ultimaEdicionEn?: Date | null
}): CertificacionObra {
  return {
    id: p.id,
    fecha: p.fecha,
    mes: p.mes,
    observaciones: p.observaciones,
    obraId: p.obraId,
    objetoObraId: p.objetoObraId,
    presupuestoId: p.presupuestoId,
    constructorId: p.constructorId,
    numeroContrato: p.numeroContrato,
    numeroFactura: p.numeroFactura,
    valorCertificado: Number(p.valorCertificado),
    descuentoMateriales: Number(p.descuentoMateriales),
    factor: p.factor ? Number(p.factor) : null,
    pagada: p.pagada,
    fechaPago: p.fechaPago,
    mesPago: p.mesPago,
    elaboradoPorId: p.elaboradoPorId,
    aprobadoPorId: p.aprobadoPorId,
    estado: p.estado as EstadoDocumento,
    ejercicioId: p.ejercicioId,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    ultimaEdicionUsuarioId: p.ultimaEdicionUsuarioId ?? null,
    ultimaEdicionEn: p.ultimaEdicionEn ?? null,
  }
}

// Includes
// (tipado explícito: evita el widening de 'ANULADO' a string y mantiene
// el tipo del resultado de findMany con las relaciones incluidas)
const presupuestoInclude: Prisma.PresupuestoObraInclude = {
  constructorItem: { select: { id: true, nombre: true } },
  elaboradoPor: { select: { id: true, nombre: true } },
  aprobadoPor: { select: { id: true, nombre: true } },
  obra: { select: { id: true, nombre: true } },
  objetoObra: {
    select: {
      id: true,
      nombre: true,
      numeroContrato: true,
      constructorContratado: true,
    },
  },
  usuario: { select: { id: true, nombre: true } },
  _count: { select: { certificaciones: true } },
  // BUG-08: certificaciones completas para calcular totalCertificado.
  certificaciones: {
    where: { estado: { not: 'ANULADO' } },
    select: { valorCertificado: true, descuentoMateriales: true, estado: true },
  },
}

const certificacionInclude = {
  constructorItem: { select: { id: true, nombre: true } },
  elaboradoPor: { select: { id: true, nombre: true } },
  aprobadoPor: { select: { id: true, nombre: true } },
  obra: { select: { id: true, nombre: true } },
  objetoObra: {
    select: {
      id: true,
      nombre: true,
      numeroContrato: true,
      constructorContratado: true,
    },
  },
  presupuesto: { select: { id: true } },
  usuario: { select: { id: true, nombre: true } },
  // v1.40.0: último editor de la certificación (sello de la tarjeta).
  ultimaEdicionUsuario: { select: { nombre: true } },
}

// ===================================================================
// REPOSITORIO: Presupuestos de Obra
// ===================================================================

export const presupuestoRepository = {
  async listar(ejercicioId: string): Promise<PresupuestoObraConRelaciones[]> {
    const items = await db.presupuestoObra.findMany({
      where: { ejercicioId },
      orderBy: { createdAt: 'desc' },
      include: presupuestoInclude,
    })
    return items.map((p) => {
      const base = mapPresupuesto(p)
      // BUG-08: total certificado REAL (la relación existía: el include
      // ya traía _count.certificaciones). Se suman las certificaciones no
      // anuladas: valorCertificado - descuentoMateriales.
      const certificaciones = (p as { certificaciones?: Array<{ valorCertificado: unknown; descuentoMateriales: unknown; estado: string }> }).certificaciones ?? []
      const totalCertificado = certificaciones
        .filter((c) => c.estado !== 'ANULADO')
        .reduce((suma, c) => suma + (Number(c.valorCertificado) - Number(c.descuentoMateriales)), 0)
      // Fórmula financiera núcleo única: src/domain/finanzas.ts (CAL-03)
      const derivados = calcularValoresFinancieros(base, totalCertificado)
      return {
        ...base,
        constructorItem: p.constructorItem,
        elaboradoPor: p.elaboradoPor,
        aprobadoPor: p.aprobadoPor,
        obra: p.obra,
        objetoObra: p.objetoObra,
        usuario: p.usuario,
        nombreResponsable: p.usuario.nombre,
        ...derivados,
      }
    })
  },

  async obtenerPorId(id: string): Promise<PresupuestoObraConRelaciones | null> {
    const item = await db.presupuestoObra.findUnique({
      where: { id },
      include: presupuestoInclude,
    })
    if (!item) return null
    const base = mapPresupuesto(item)
    const totalCertificado = 0
    // Fórmula financiera núcleo única: src/domain/finanzas.ts (CAL-03)
    const derivados = calcularValoresFinancieros(base, totalCertificado)
    return {
      ...base,
      constructorItem: item.constructorItem,
      elaboradoPor: item.elaboradoPor,
      aprobadoPor: item.aprobadoPor,
      obra: item.obra,
      objetoObra: item.objetoObra,
      usuario: item.usuario,
      nombreResponsable: item.usuario.nombre,
      ...derivados,
    }
  },

  async crear(input: {
    observaciones?: string | null
    obraId: string
    objetoObraId: string
    constructorId?: string | null
    numeroContrato?: string | null
    valorContratoInicial?: number | null
    suplemento1?: number | null
    suplemento2?: number | null
    suplemento3?: number | null
    suplemento4?: number | null
    elaboradoPorId?: string | null
    aprobadoPorId?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<PresupuestoObra> {
    const nuevo = await db.presupuestoObra.create({ data: input })
    return mapPresupuesto(nuevo)
  },

  async actualizar(
    id: string,
    input: Partial<{
      observaciones: string | null
      objetoObraId: string
      constructorId: string | null
      numeroContrato: string | null
      valorContratoInicial: number | null
      suplemento1: number | null
      suplemento2: number | null
      suplemento3: number | null
      suplemento4: number | null
      elaboradoPorId: string | null
      aprobadoPorId: string | null
      estado: EstadoDocumento
    }>,
  ): Promise<PresupuestoObra> {
    const actualizado = await db.presupuestoObra.update({
      where: { id },
      data: input,
    })
    return mapPresupuesto(actualizado)
  },

  async eliminar(id: string): Promise<void> {
    await db.presupuestoObra.delete({ where: { id } })
  },
}

// ===================================================================
// REPOSITORIO: Certificaciones de Obra
// ===================================================================

export const certificacionRepository = {
  async listar(ejercicioId: string): Promise<CertificacionObraConRelaciones[]> {
    const items = await db.certificacionObra.findMany({
      where: { ejercicioId },
      orderBy: { fecha: 'desc' },
      include: certificacionInclude,
    })
    return items.map((p) => {
      const base = mapCertificacion(p)
      return {
        ...base,
        constructorItem: p.constructorItem,
        elaboradoPor: p.elaboradoPor,
        aprobadoPor: p.aprobadoPor,
        obra: p.obra,
        objetoObra: p.objetoObra,
        presupuesto: p.presupuesto,
        usuario: p.usuario,
        nombreResponsable: p.usuario.nombre,
        nombreUltimaEdicion: p.ultimaEdicionUsuario?.nombre ?? null,
        ultimaEdicionEn: p.ultimaEdicionEn ?? null,
        totalFactura: base.valorCertificado - base.descuentoMateriales,
        valorCalculado: base.factor !== null ? (base.valorCertificado - base.descuentoMateriales) * (base.factor / 100) : null,
      }
    })
  },

  async obtenerPorId(id: string): Promise<CertificacionObraConRelaciones | null> {
    const item = await db.certificacionObra.findUnique({
      where: { id },
      include: certificacionInclude,
    })
    if (!item) return null
    const base = mapCertificacion(item)
    return {
      ...base,
      constructorItem: item.constructorItem,
      elaboradoPor: item.elaboradoPor,
      aprobadoPor: item.aprobadoPor,
      obra: item.obra,
      objetoObra: item.objetoObra,
      presupuesto: item.presupuesto,
      usuario: item.usuario,
      nombreResponsable: item.usuario.nombre,
      nombreUltimaEdicion: item.ultimaEdicionUsuario?.nombre ?? null,
      ultimaEdicionEn: item.ultimaEdicionEn ?? null,
      totalFactura: base.valorCertificado - base.descuentoMateriales,
        valorCalculado: base.factor !== null ? (base.valorCertificado - base.descuentoMateriales) * (base.factor / 100) : null,
    }
  },

  /**
   * Lista certificaciones asociadas a un objeto de obra específico.
   * Se usa para calcular el totalCertificado en el objeto.
   */
  async listarPorObjetoObra(objetoObraId: string): Promise<CertificacionObraConRelaciones[]> {
    const items = await db.certificacionObra.findMany({
      where: { objetoObraId },
      orderBy: { fecha: 'desc' },
      include: certificacionInclude,
    })
    return items.map((p) => {
      const base = mapCertificacion(p)
      return {
        ...base,
        constructorItem: p.constructorItem,
        elaboradoPor: p.elaboradoPor,
        aprobadoPor: p.aprobadoPor,
        obra: p.obra,
        objetoObra: p.objetoObra,
        presupuesto: p.presupuesto,
        usuario: p.usuario,
        nombreResponsable: p.usuario.nombre,
        nombreUltimaEdicion: p.ultimaEdicionUsuario?.nombre ?? null,
        ultimaEdicionEn: p.ultimaEdicionEn ?? null,
        totalFactura: base.valorCertificado - base.descuentoMateriales,
        valorCalculado: base.factor !== null ? (base.valorCertificado - base.descuentoMateriales) * (base.factor / 100) : null,
      }
    })
  },

  async crear(input: {
    fecha: Date
    mes: string
    observaciones?: string | null
    obraId: string
    objetoObraId: string
    presupuestoId?: string | null
    constructorId?: string | null
    numeroContrato?: string | null
    numeroFactura?: string | null
    valorCertificado: number
    descuentoMateriales?: number
    factor?: number | null
    elaboradoPorId?: string | null
    aprobadoPorId?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<CertificacionObra> {
    const nuevo = await db.certificacionObra.create({
      data: {
        ...input,
        descuentoMateriales: input.descuentoMateriales ?? 0,
        // v1.40.0: el autor de la certificación es su primera edición.
        ultimaEdicionUsuarioId: input.usuarioId,
        ultimaEdicionEn: new Date(),
      },
    })
    return mapCertificacion(nuevo)
  },

  async actualizar(
    id: string,
    input: Partial<{
      fecha: Date
      mes: string
      observaciones: string | null
      objetoObraId: string
      presupuestoId: string | null
      constructorId: string | null
      numeroContrato: string | null
      numeroFactura: string | null
      valorCertificado: number
      descuentoMateriales: number
      pagada: boolean
      elaboradoPorId: string | null
      aprobadoPorId: string | null
      estado: EstadoDocumento
    }>,
  ): Promise<CertificacionObra> {
    // === Manejo automático de fechaPago y mesPago ===
    // Si el input incluye 'pagada', ajustar fechaPago y mesPago:
    //   - pagada = true  → fechaPago = ahora, mesPago = "Mes Año" actual
    //   - pagada = false → fechaPago = null, mesPago = null (se desmarca)
    const data: Record<string, unknown> = { ...input }
    if (input.pagada !== undefined) {
      if (input.pagada) {
        const ahora = new Date()
        data.pagada = true
        data.fechaPago = ahora
        data.mesPago = `${MESES[ahora.getUTCMonth()]} ${ahora.getUTCFullYear()}`
      } else {
        // Desmarcar como pagada: limpiar fechaPago y mesPago
        data.pagada = false
        data.fechaPago = null
        data.mesPago = null
      }
    }
    const actualizado = await db.certificacionObra.update({
      where: { id },
      data,
    })
    return mapCertificacion(actualizado)
  },

  async eliminar(id: string): Promise<void> {
    await db.certificacionObra.delete({ where: { id } })
  },

  /**
   * v1.40.0: estampa la "última edición" de la certificación. Se llama
   * al ABRIR (editar/adjuntos escáner) y tras cada mutación (editar,
   * marcar pagada, adjuntar/eliminar escáner). Silencioso si la
   * certificación no existe: el sello es informativo, jamás rompe la
   * operación principal.
   */
  async registrarUltimaEdicion(id: string, usuarioId: string): Promise<void> {
    await db.certificacionObra
      .update({
        where: { id },
        data: {
          ultimaEdicionUsuarioId: usuarioId,
          ultimaEdicionEn: new Date(),
        },
      })
      .catch(() => {
        // Certificación inexistente o eliminada: nada que estampar.
      })
  },
}
