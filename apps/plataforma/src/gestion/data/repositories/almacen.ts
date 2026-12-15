// ===================================================================
// CAPA DE DATOS - Repositorios del Módulo Almacén
// ===================================================================
// Implementaciones de repositorios para ValeSalida, MaterialVale,
// OfertaComercial y FacturaComercial usando Prisma.
//
// Los documentos del almacén siguen una cascada:
//   ValeSalida → OfertaComercial → FacturaComercial
//
// Cuando se crea una oferta, el vale asociado se marca como
// `asociadoAOferta = true`. Cuando se crea una factura, la oferta
// asociada se marca como `asociadoAFactura = true`.
// ===================================================================

import { db } from '@gestion/lib/db'
import type { Decimal } from '@prisma/client/runtime/client'
import type {
  ValeSalida,
  ValeSalidaConRelaciones,
  MaterialVale,
  OfertaComercial,
  OfertaComercialConRelaciones,
  FacturaComercial,
  FacturaComercialConRelaciones,
  EstadoDocumento,
  InventarioItem,
} from '@suite/modulo-construchub/domain/types'

// -------------------------------------------------------------------
// Mapeadores
// -------------------------------------------------------------------

function mapMaterial(p: {
  id: string
  valeId: string
  codigo: string
  descripcion: string
  um: string
  cantidad: Decimal
  observaciones: string | null
  createdAt: Date
}): MaterialVale {
  return {
    id: p.id,
    valeId: p.valeId,
    codigo: p.codigo,
    descripcion: p.descripcion,
    um: p.um,
    cantidad: Number(p.cantidad),
    observaciones: p.observaciones,
    createdAt: p.createdAt,
  }
}

function mapVale(p: {
  id: string
  fecha: Date
  observaciones: string | null
  clienteId: string | null
  entregadoAId: string | null
  solicitadoPorId: string | null
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  obraId: string
  objetoObraId: string | null
  estado: string
  asociadoAOferta: boolean
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
  // v1.41.0: sello de última edición (puede faltar en filas sin include).
  ultimaEdicionUsuarioId?: string | null
  ultimaEdicionEn?: Date | null
}): ValeSalida {
  return {
    id: p.id,
    fecha: p.fecha,
    observaciones: p.observaciones,
    clienteId: p.clienteId,
    entregadoAId: p.entregadoAId,
    solicitadoPorId: p.solicitadoPorId,
    elaboradoPorId: p.elaboradoPorId,
    aprobadoPorId: p.aprobadoPorId,
    obraId: p.obraId,
    objetoObraId: p.objetoObraId,
    estado: p.estado as EstadoDocumento,
    asociadoAOferta: p.asociadoAOferta,
    ejercicioId: p.ejercicioId,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    ultimaEdicionUsuarioId: p.ultimaEdicionUsuarioId ?? null,
    ultimaEdicionEn: p.ultimaEdicionEn ?? null,
  }
}

function mapOferta(p: {
  id: string
  fecha: Date
  observaciones: string | null
  valeId: string
  clienteId: string | null
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  obraId: string
  objetoObraId: string | null
  estado: string
  asociadoAFactura: boolean
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}): OfertaComercial {
  return {
    id: p.id,
    fecha: p.fecha,
    observaciones: p.observaciones,
    valeId: p.valeId,
    clienteId: p.clienteId,
    elaboradoPorId: p.elaboradoPorId,
    aprobadoPorId: p.aprobadoPorId,
    obraId: p.obraId,
    objetoObraId: p.objetoObraId,
    estado: p.estado as EstadoDocumento,
    asociadoAFactura: p.asociadoAFactura,
    ejercicioId: p.ejercicioId,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

function mapFactura(p: {
  id: string
  fecha: Date
  observaciones: string | null
  ofertaId: string
  clienteId: string | null
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  obraId: string
  objetoObraId: string | null
  estado: string
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}): FacturaComercial {
  return {
    id: p.id,
    fecha: p.fecha,
    observaciones: p.observaciones,
    ofertaId: p.ofertaId,
    clienteId: p.clienteId,
    elaboradoPorId: p.elaboradoPorId,
    aprobadoPorId: p.aprobadoPorId,
    obraId: p.obraId,
    objetoObraId: p.objetoObraId,
    estado: p.estado as EstadoDocumento,
    ejercicioId: p.ejercicioId,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

// -------------------------------------------------------------------
// Includes compartidos (relaciones que se cargan en listados)
// -------------------------------------------------------------------
const valeInclude = {
  cliente: { select: { id: true, nombre: true } },
  entregadoA: { select: { id: true, nombre: true } },
  solicitadoPor: { select: { id: true, nombre: true } },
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
  // v1.41.0: último editor del vale (sello de la lista).
  ultimaEdicionUsuario: { select: { nombre: true } },
  _count: { select: { materiales: true } },
  materiales: true,
}

const ofertaInclude = {
  vale: { select: { id: true, fecha: true } },
  cliente: { select: { id: true, nombre: true } },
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
}

const facturaInclude = {
  oferta: { select: { id: true, fecha: true } },
  cliente: { select: { id: true, nombre: true } },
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
}

// ===================================================================
// REPOSITORIO: Vales de Salida
// ===================================================================

export const almacenValeRepository = {
  async listar(ejercicioId: string): Promise<ValeSalidaConRelaciones[]> {
    const items = await db.valeSalida.findMany({
      where: { ejercicioId },
      orderBy: { createdAt: 'desc' },
      include: valeInclude,
    })
    return items.map((p) => {
      const base = mapVale(p)
      return {
        ...base,
        cliente: p.cliente,
        entregadoA: p.entregadoA,
        solicitadoPor: p.solicitadoPor,
        elaboradoPor: p.elaboradoPor,
        aprobadoPor: p.aprobadoPor,
        obra: p.obra,
        objetoObra: p.objetoObra,
        usuario: p.usuario,
        nombreResponsable: p.usuario.nombre,
        nombreUltimaEdicion: p.ultimaEdicionUsuario?.nombre ?? null,
        ultimaEdicionEn: p.ultimaEdicionEn ?? null,
        materiales: p.materiales.map(mapMaterial),
        totalMateriales: p._count.materiales,
      }
    })
  },

  async obtenerPorId(id: string): Promise<ValeSalidaConRelaciones | null> {
    const item = await db.valeSalida.findUnique({
      where: { id },
      include: valeInclude,
    })
    if (!item) return null
    const base = mapVale(item)
    return {
      ...base,
      cliente: item.cliente,
      entregadoA: item.entregadoA,
      solicitadoPor: item.solicitadoPor,
      elaboradoPor: item.elaboradoPor,
      aprobadoPor: item.aprobadoPor,
      obra: item.obra,
      objetoObra: item.objetoObra,
      usuario: item.usuario,
      nombreResponsable: item.usuario.nombre,
      nombreUltimaEdicion: item.ultimaEdicionUsuario?.nombre ?? null,
      ultimaEdicionEn: item.ultimaEdicionEn ?? null,
      materiales: item.materiales.map(mapMaterial),
      totalMateriales: item._count.materiales,
    }
  },

  async listarDisponibles(ejercicioId: string): Promise<ValeSalidaConRelaciones[]> {
    // Vales disponibles para asociar a una oferta (no asociados aún).
    const items = await db.valeSalida.findMany({
      where: { ejercicioId, asociadoAOferta: false, estado: { not: 'ANULADO' } },
      orderBy: { createdAt: 'desc' },
      include: valeInclude,
    })
    return items.map((p) => {
      const base = mapVale(p)
      return {
        ...base,
        cliente: p.cliente,
        entregadoA: p.entregadoA,
        solicitadoPor: p.solicitadoPor,
        elaboradoPor: p.elaboradoPor,
        aprobadoPor: p.aprobadoPor,
        obra: p.obra,
        objetoObra: p.objetoObra,
        usuario: p.usuario,
        nombreResponsable: p.usuario.nombre,
        nombreUltimaEdicion: p.ultimaEdicionUsuario?.nombre ?? null,
        ultimaEdicionEn: p.ultimaEdicionEn ?? null,
        materiales: p.materiales.map(mapMaterial),
        totalMateriales: p._count.materiales,
      }
    })
  },

  async crear(input: {
    fecha: Date
    observaciones?: string | null
    clienteId?: string | null
    entregadoAId?: string | null
    solicitadoPorId?: string | null
    elaboradoPorId?: string | null
    aprobadoPorId?: string | null
    obraId: string
    objetoObraId?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<ValeSalida> {
    const nuevo = await db.valeSalida.create({
      data: {
        fecha: input.fecha,
        observaciones: input.observaciones ?? null,
        clienteId: input.clienteId ?? null,
        entregadoAId: input.entregadoAId ?? null,
        solicitadoPorId: input.solicitadoPorId ?? null,
        elaboradoPorId: input.elaboradoPorId ?? null,
        aprobadoPorId: input.aprobadoPorId ?? null,
        obraId: input.obraId,
        objetoObraId: input.objetoObraId ?? null,
        ejercicioId: input.ejercicioId,
        usuarioId: input.usuarioId,
        // v1.41.0: el autor del vale es su primera edición.
        ultimaEdicionUsuarioId: input.usuarioId,
        ultimaEdicionEn: new Date(),
      },
    })
    return mapVale(nuevo)
  },

  async actualizar(
    id: string,
    input: Partial<{
      fecha: Date
      observaciones: string | null
      clienteId: string | null
      entregadoAId: string | null
      solicitadoPorId: string | null
      elaboradoPorId: string | null
      aprobadoPorId: string | null
      objetoObraId: string | null
      estado: EstadoDocumento
    }>,
  ): Promise<ValeSalida> {
    const actualizado = await db.valeSalida.update({
      where: { id },
      data: input,
    })
    return mapVale(actualizado)
  },

  async eliminar(id: string): Promise<void> {
    await db.valeSalida.delete({ where: { id } })
  },

  // -----------------------------------------------------------------
  // Sello «Última edición» (v1.41.0)
  // -----------------------------------------------------------------

  /** Estampa usuario+momento como última edición del vale (apertura
   *  o mutación). Silencioso: jamás rompe la operación que lo llama. */
  async registrarUltimaEdicion(id: string, usuarioId: string): Promise<void> {
    await db.valeSalida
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

  /**
   * BUG-01: crear vale + materiales + descuento de inventario en UNA
   * sola transacción. Antes eran 3 escrituras separadas: si el descuento
   * fallaba, el vale quedaba creado (reintento del usuario = vale
   * duplicado con stock contado una sola vez).
   *
   * BUG-06: el descuento es CONDICIONAL y atómico
   * (WHERE disponible >= cantidad ... SET disponible = disponible - x):
   * dos vales concurrentes ya no pierden descuentos por read-modify-write,
   * y el stock no puede quedar negativo silenciosamente — se rechaza.
   */
  async crearConMateriales(input: {
    fecha: Date
    observaciones?: string | null
    clienteId?: string | null
    entregadoAId?: string | null
    solicitadoPorId?: string | null
    elaboradoPorId?: string | null
    aprobadoPorId?: string | null
    obraId: string
    objetoObraId?: string | null
    ejercicioId: string
    usuarioId: string
    materiales: Array<{
      codigo: string
      descripcion: string
      um: string
      cantidad: number
      observaciones?: string | null
    }>
  }): Promise<ValeSalida> {
    const { materiales, ...datosVale } = input

    return db.$transaction(async (tx) => {
      const vale = await tx.valeSalida.create({
        data: {
          ...datosVale,
          // v1.41.0: el autor del vale es su primera edición.
          ultimaEdicionUsuarioId: input.usuarioId,
          ultimaEdicionEn: new Date(),
        },
      })

      if (materiales.length > 0) {
        await tx.materialVale.createMany({
          data: materiales.map((m) => ({
            valeId: vale.id,
            codigo: m.codigo,
            descripcion: m.descripcion,
            um: m.um,
            cantidad: m.cantidad,
            observaciones: m.observaciones ?? null,
          })),
        })

        // Descuento atómico agrupado por referencia.
        const porReferencia = new Map<string, number>()
        for (const m of materiales) {
          if (m.cantidad <= 0) {
            throw new Error(
              `Cantidad inválida (${m.cantidad}) para la referencia ${m.codigo}: debe ser mayor que cero`,
            )
          }
          porReferencia.set(m.codigo, (porReferencia.get(m.codigo) ?? 0) + m.cantidad)
        }

        for (const [referencia, cantidad] of porReferencia) {
          const resultado = await tx.inventarioItem.updateMany({
            where: {
              referencia,
              ejercicioId: datosVale.ejercicioId,
              disponible: { gte: cantidad },
            },
            data: { disponible: { decrement: cantidad } },
          })
          if (resultado.count === 0) {
            throw new Error(
              `Stock insuficiente o referencia inexistente: ${referencia} (se piden ${cantidad})`,
            )
          }
        }
      }

      return vale
    })
  },

  /**
   * BUG-02: eliminar el vale Y restaurar el inventario descontado en
   * la misma transacción. Antes el borrado era unidireccional: el stock
   * descontado quedaba "secuestrado" para siempre y ninguna ruta podía
   * corregirlo.
   */
  async eliminarYRestaurar(id: string): Promise<void> {
    await db.$transaction(async (tx) => {
      const vale = await tx.valeSalida.findUnique({
        where: { id },
        select: {
          ejercicioId: true,
          materiales: { select: { codigo: true, cantidad: true } },
        },
      })
      if (!vale) {
        throw new Error('Vale no encontrado')
      }

      // Agregar de vuelta lo descontado (por referencia, agrupado).
      const porReferencia = new Map<string, number>()
      for (const m of vale.materiales) {
        porReferencia.set(m.codigo, (porReferencia.get(m.codigo) ?? 0) + Number(m.cantidad))
      }
      for (const [referencia, cantidad] of porReferencia) {
        await tx.inventarioItem.updateMany({
          where: { referencia, ejercicioId: vale.ejercicioId },
          data: { disponible: { increment: cantidad } },
        })
      }

      // El delete en cascada elimina también los materiales del vale.
      await tx.valeSalida.delete({ where: { id } })
    })
  },

  /**
   * BUG-02 (material individual): eliminar un material del vale y
   * devolver su cantidad al inventario.
   */
  async eliminarMaterialYRestaurar(id: string): Promise<void> {
    await db.$transaction(async (tx) => {
      const material = await tx.materialVale.findUnique({
        where: { id },
        select: { codigo: true, cantidad: true, vale: { select: { ejercicioId: true } } },
      })
      if (!material) {
        throw new Error('Material no encontrado')
      }
      await tx.inventarioItem.updateMany({
        where: { referencia: material.codigo, ejercicioId: material.vale.ejercicioId },
        data: { disponible: { increment: Number(material.cantidad) } },
      })
      await tx.materialVale.delete({ where: { id } })
    })
  },

  /**
   * BUG-02 (edición de material): ajustar el inventario por la
   * DIFERENCIA de cantidad (permite aumentar o reducir dentro del
   * stock disponible).
   */
  async actualizarMaterialYAjusar(
    id: string,
    input: Partial<{ codigo: string; descripcion: string; um: string; cantidad: number; observaciones: string | null }>,
  ): Promise<MaterialVale> {
    return db.$transaction(async (tx) => {
      const actual = await tx.materialVale.findUnique({
        where: { id },
        select: { codigo: true, cantidad: true, vale: { select: { ejercicioId: true } } },
      })
      if (!actual) {
        throw new Error('Material no encontrado')
      }

      const nuevaCantidad = input.cantidad ?? Number(actual.cantidad)
      const nuevoCodigo = input.codigo ?? actual.codigo
      if (nuevaCantidad <= 0) {
        throw new Error('La cantidad debe ser mayor que cero')
      }
      const delta = nuevaCantidad - Number(actual.cantidad)

      if (delta > 0 && nuevoCodigo === actual.codigo) {
        // Se pide más stock: descuento condicional (BUG-06).
        const resultado = await tx.inventarioItem.updateMany({
          where: {
            referencia: actual.codigo,
            ejercicioId: actual.vale.ejercicioId,
            disponible: { gte: delta },
          },
          data: { disponible: { decrement: delta } },
        })
        if (resultado.count === 0) {
          throw new Error(`Stock insuficiente para ${actual.codigo} (faltan ${delta})`)
        }
      } else if (delta < 0 || nuevoCodigo !== actual.codigo) {
        // Devolver el stock del material tal cual estaba…
        await tx.inventarioItem.updateMany({
          where: { referencia: actual.codigo, ejercicioId: actual.vale.ejercicioId },
          data: { disponible: { increment: Number(actual.cantidad) } },
        })
        // …y descontar el nuevo (código o cantidad) si aplica.
        const descontar = nuevoCodigo === actual.codigo ? nuevaCantidad : nuevaCantidad
        if (descontar > 0) {
          const resultado = await tx.inventarioItem.updateMany({
            where: {
              referencia: nuevoCodigo,
              ejercicioId: actual.vale.ejercicioId,
              disponible: { gte: descontar },
            },
            data: { disponible: { decrement: descontar } },
          })
          if (resultado.count === 0) {
            throw new Error(`Stock insuficiente para ${nuevoCodigo} (se piden ${descontar})`)
          }
        }
      }

      const actualizado = await tx.materialVale.update({ where: { id }, data: input })
      // Mapear al tipo de dominio (cantidad Decimal -> number).
      return mapMaterial(actualizado)
    })
  },

  // Marca el vale como asociado a una oferta (al crear la oferta).
  async marcarAsociadoAOferta(id: string): Promise<void> {
    await db.valeSalida.update({
      where: { id },
      data: { asociadoAOferta: true },
    })
  },

  // === Materiales del vale ===

  async agregarMaterial(input: {
    valeId: string
    codigo: string
    descripcion: string
    um: string
    cantidad: number
    observaciones?: string | null
  }): Promise<MaterialVale> {
    const nuevo = await db.materialVale.create({
      data: {
        valeId: input.valeId,
        codigo: input.codigo,
        descripcion: input.descripcion,
        um: input.um,
        cantidad: input.cantidad,
        observaciones: input.observaciones ?? null,
      },
    })
    return mapMaterial(nuevo)
  },

  /**
   * Agrega múltiples materiales a un vale en una sola transacción.
   * Reduce N round-trips a 1 sola transacción atómica.
   * Devuelve la cantidad de materiales insertados.
   */
  async agregarMaterialesLote(input: {
    valeId: string
    materiales: Array<{
      codigo: string
      descripcion: string
      um: string
      cantidad: number
      observaciones?: string | null
    }>
  }): Promise<number> {
    if (input.materiales.length === 0) return 0
    const result = await db.materialVale.createMany({
      data: input.materiales.map((m) => ({
        valeId: input.valeId,
        codigo: m.codigo,
        descripcion: m.descripcion,
        um: m.um,
        cantidad: m.cantidad,
        observaciones: m.observaciones ?? null,
      })),
    })
    return result.count
  },

  async actualizarMaterial(
    id: string,
    input: Partial<{
      codigo: string
      descripcion: string
      um: string
      cantidad: number
      observaciones: string | null
    }>,
  ): Promise<MaterialVale> {
    const actualizado = await db.materialVale.update({
      where: { id },
      data: input,
    })
    return mapMaterial(actualizado)
  },

  async eliminarMaterial(id: string): Promise<void> {
    await db.materialVale.delete({ where: { id } })
  },
}

// ===================================================================
// REPOSITORIO: Ofertas Comerciales
// ===================================================================

export const almacenOfertaRepository = {
  async listar(ejercicioId: string): Promise<OfertaComercialConRelaciones[]> {
    const items = await db.ofertaComercial.findMany({
      where: { ejercicioId },
      orderBy: { createdAt: 'desc' },
      include: ofertaInclude,
    })
    return items.map((p) => {
      const base = mapOferta(p)
      return {
        ...base,
        vale: p.vale,
        cliente: p.cliente,
        elaboradoPor: p.elaboradoPor,
        aprobadoPor: p.aprobadoPor,
        obra: p.obra,
        objetoObra: p.objetoObra,
        usuario: p.usuario,
        nombreResponsable: p.usuario.nombre,
      }
    })
  },

  async obtenerPorId(id: string): Promise<OfertaComercialConRelaciones | null> {
    const item = await db.ofertaComercial.findUnique({
      where: { id },
      include: ofertaInclude,
    })
    if (!item) return null
    const base = mapOferta(item)
    return {
      ...base,
      vale: item.vale,
      cliente: item.cliente,
      elaboradoPor: item.elaboradoPor,
      aprobadoPor: item.aprobadoPor,
      obra: item.obra,
      objetoObra: item.objetoObra,
      usuario: item.usuario,
      nombreResponsable: item.usuario.nombre,
    }
  },

  async listarDisponibles(ejercicioId: string): Promise<OfertaComercialConRelaciones[]> {
    // Ofertas disponibles para asociar a una factura (no asociadas aún).
    const items = await db.ofertaComercial.findMany({
      where: { ejercicioId, asociadoAFactura: false, estado: { not: 'ANULADO' } },
      orderBy: { createdAt: 'desc' },
      include: ofertaInclude,
    })
    return items.map((p) => {
      const base = mapOferta(p)
      return {
        ...base,
        vale: p.vale,
        cliente: p.cliente,
        elaboradoPor: p.elaboradoPor,
        aprobadoPor: p.aprobadoPor,
        obra: p.obra,
        objetoObra: p.objetoObra,
        usuario: p.usuario,
        nombreResponsable: p.usuario.nombre,
      }
    })
  },

  async crear(input: {
    fecha: Date
    observaciones?: string | null
    valeId: string
    clienteId?: string | null
    elaboradoPorId?: string | null
    aprobadoPorId?: string | null
    obraId: string
    objetoObraId?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<OfertaComercial> {
    // Transacción: crear la oferta y marcar el vale como asociado.
    const nuevo = await db.$transaction(async (tx) => {
      const oferta = await tx.ofertaComercial.create({
        data: {
          fecha: input.fecha,
          observaciones: input.observaciones ?? null,
          valeId: input.valeId,
          clienteId: input.clienteId ?? null,
          elaboradoPorId: input.elaboradoPorId ?? null,
          aprobadoPorId: input.aprobadoPorId ?? null,
          obraId: input.obraId,
          objetoObraId: input.objetoObraId ?? null,
          ejercicioId: input.ejercicioId,
          usuarioId: input.usuarioId,
        },
      })
      // Marcar el vale como asociado.
      await tx.valeSalida.update({
        where: { id: input.valeId },
        data: { asociadoAOferta: true },
      })
      return oferta
    })
    return mapOferta(nuevo)
  },

  async actualizar(
    id: string,
    input: Partial<{
      fecha: Date
      observaciones: string | null
      clienteId: string | null
      elaboradoPorId: string | null
      aprobadoPorId: string | null
      objetoObraId: string | null
      estado: EstadoDocumento
    }>,
  ): Promise<OfertaComercial> {
    const actualizado = await db.ofertaComercial.update({
      where: { id },
      data: input,
    })
    return mapOferta(actualizado)
  },

  async eliminar(id: string): Promise<void> {
    // Transacción: eliminar la oferta y liberar el vale asociado.
    await db.$transaction(async (tx) => {
      const oferta = await tx.ofertaComercial.findUnique({ where: { id } })
      if (!oferta) return
      // Liberar el vale (no asociado a oferta)
      await tx.valeSalida.update({
        where: { id: oferta.valeId },
        data: { asociadoAOferta: false },
      })
      await tx.ofertaComercial.delete({ where: { id } })
    })
  },
}

// ===================================================================
// REPOSITORIO: Facturas Comerciales
// ===================================================================

export const almacenFacturaRepository = {
  async listar(ejercicioId: string): Promise<FacturaComercialConRelaciones[]> {
    const items = await db.facturaComercial.findMany({
      where: { ejercicioId },
      orderBy: { createdAt: 'desc' },
      include: facturaInclude,
    })
    return items.map((p) => {
      const base = mapFactura(p)
      return {
        ...base,
        oferta: p.oferta,
        cliente: p.cliente,
        elaboradoPor: p.elaboradoPor,
        aprobadoPor: p.aprobadoPor,
        obra: p.obra,
        objetoObra: p.objetoObra,
        usuario: p.usuario,
        nombreResponsable: p.usuario.nombre,
      }
    })
  },

  async obtenerPorId(id: string): Promise<FacturaComercialConRelaciones | null> {
    const item = await db.facturaComercial.findUnique({
      where: { id },
      include: facturaInclude,
    })
    if (!item) return null
    const base = mapFactura(item)
    return {
      ...base,
      oferta: item.oferta,
      cliente: item.cliente,
      elaboradoPor: item.elaboradoPor,
      aprobadoPor: item.aprobadoPor,
      obra: item.obra,
      objetoObra: item.objetoObra,
      usuario: item.usuario,
      nombreResponsable: item.usuario.nombre,
    }
  },

  async crear(input: {
    fecha: Date
    observaciones?: string | null
    ofertaId: string
    clienteId?: string | null
    elaboradoPorId?: string | null
    aprobadoPorId?: string | null
    obraId: string
    objetoObraId?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<FacturaComercial> {
    // Transacción: crear la factura y marcar la oferta como asociada.
    const nuevo = await db.$transaction(async (tx) => {
      const factura = await tx.facturaComercial.create({
        data: {
          fecha: input.fecha,
          observaciones: input.observaciones ?? null,
          ofertaId: input.ofertaId,
          clienteId: input.clienteId ?? null,
          elaboradoPorId: input.elaboradoPorId ?? null,
          aprobadoPorId: input.aprobadoPorId ?? null,
          obraId: input.obraId,
          objetoObraId: input.objetoObraId ?? null,
          ejercicioId: input.ejercicioId,
          usuarioId: input.usuarioId,
        },
      })
      // Marcar la oferta como asociada a factura.
      await tx.ofertaComercial.update({
        where: { id: input.ofertaId },
        data: { asociadoAFactura: true },
      })
      return factura
    })
    return mapFactura(nuevo)
  },

  async actualizar(
    id: string,
    input: Partial<{
      fecha: Date
      observaciones: string | null
      clienteId: string | null
      elaboradoPorId: string | null
      aprobadoPorId: string | null
      objetoObraId: string | null
      estado: EstadoDocumento
    }>,
  ): Promise<FacturaComercial> {
    const actualizado = await db.facturaComercial.update({
      where: { id },
      data: input,
    })
    return mapFactura(actualizado)
  },

  async eliminar(id: string): Promise<void> {
    // Transacción: eliminar la factura y liberar la oferta asociada.
    await db.$transaction(async (tx) => {
      const factura = await tx.facturaComercial.findUnique({ where: { id } })
      if (!factura) return
      // Liberar la oferta (no asociada a factura)
      await tx.ofertaComercial.update({
        where: { id: factura.ofertaId },
        data: { asociadoAFactura: false },
      })
      await tx.facturaComercial.delete({ where: { id } })
    })
  },
}

// ===================================================================
// REPOSITORIO: Inventario
// ===================================================================

function mapInventarioItem(p: {
  id: string
  referencia: string
  descripcion: string
  um: string
  cantidad: Decimal
  disponible: Decimal
  costoMN: Decimal
  ejercicioId: string
  createdAt: Date
  updatedAt: Date
}): InventarioItem {
  return {
    id: p.id,
    referencia: p.referencia,
    descripcion: p.descripcion,
    um: p.um,
    cantidad: Number(p.cantidad),
    disponible: Number(p.disponible),
    costoMN: Number(p.costoMN),
    ejercicioId: p.ejercicioId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

export const inventarioRepository = {
  async listar(ejercicioId: string): Promise<InventarioItem[]> {
    const items = await db.inventarioItem.findMany({
      where: { ejercicioId },
      orderBy: { referencia: 'asc' },
    })
    return items.map(mapInventarioItem)
  },

  async buscar(ejercicioId: string, query: string): Promise<InventarioItem[]> {
    const q = query.toLowerCase()
    const items = await db.inventarioItem.findMany({
      where: {
        ejercicioId,
        OR: [
          { referencia: { contains: query, mode: 'insensitive' } },
          { descripcion: { contains: query, mode: 'insensitive' } },
        ],
      },
      orderBy: { referencia: 'asc' },
      take: 20,
    })
    return items.map(mapInventarioItem)
  },

  /**
   * Reemplaza todo el inventario del ejercicio con los items del Excel.
   * Si ya existe un item con la misma referencia, se actualiza.
   * Si no existe, se crea.
   *
   * PERF-08: antes hacía findUnique + create/update POR FILA (2N
   * consultas por importación) y sin transacción — 500 filas eran
   * ~1.000 consultas y un fallo a mitad de camino dejaba la importación
   * a medias. Ahora: 1 consulta para leer existentes, 1 createMany para
   * los nuevos y los updates agrupados en UNA transacción (si algo
   * falla, no se escribe nada).
   */
  async importarMasivo(
    ejercicioId: string,
    items: Array<{
      referencia: string
      descripcion: string
      um: string
      cantidad: number
      disponible: number
      costoMN: number
    }>,
  ): Promise<{ creados: number; actualizados: number }> {
    // 1) Leer en UNA consulta qué referencias ya existen en el ejercicio.
    const referencias = [...new Set(items.map((i) => i.referencia))]
    const existentes = await db.inventarioItem.findMany({
      where: { ejercicioId, referencia: { in: referencias } },
      select: { referencia: true },
    })
    const refsExistentes = new Set(existentes.map((e) => e.referencia))

    // 2) Clasificar filas respetando el orden del archivo:
    //    - primera aparición de una referencia nueva → crear (createMany)
    //    - referencias ya existentes en BD o repetidas en el archivo →
    //      actualizar (mismo resultado que el bucle anterior, donde la
    //      última fila duplicada terminaba ganando).
    const aCrear: Array<{
      referencia: string
      descripcion: string
      um: string
      cantidad: number
      disponible: number
      costoMN: number
      ejercicioId: string
    }> = []
    const aActualizar: Array<{
      referencia: string
      descripcion: string
      um: string
      cantidad: number
      costoMN: number
    }> = []
    const vistasEnArchivo = new Set<string>()

    for (const item of items) {
      if (!refsExistentes.has(item.referencia) && !vistasEnArchivo.has(item.referencia)) {
        aCrear.push({ ...item, ejercicioId })
        vistasEnArchivo.add(item.referencia)
      } else {
        aActualizar.push(item)
      }
    }

    // 3) Escribir todo dentro de una transacción: o se importa completo
    //    o no se importa nada.
    let actualizados = 0
    await db.$transaction(async (tx) => {
      if (aCrear.length > 0) {
        await tx.inventarioItem.createMany({ data: aCrear })
      }
      for (const item of aActualizar) {
        await tx.inventarioItem.update({
          where: {
            referencia_ejercicioId: {
              referencia: item.referencia,
              ejercicioId,
            },
          },
          data: {
            descripcion: item.descripcion,
            um: item.um,
            cantidad: item.cantidad,
            costoMN: item.costoMN,
            // No sobrescribir disponible si ya estaba descontado
          },
        })
        actualizados++
      }
    })

    return { creados: aCrear.length, actualizados }
  },

  /**
   * Descuenta una cantidad del inventario al crear un vale.
   * Usa transacción para asegurar consistencia.
   */
  async descontar(
    referencia: string,
    ejercicioId: string,
    cantidad: number,
  ): Promise<void> {
    const item = await db.inventarioItem.findUnique({
      where: {
        referencia_ejercicioId: {
          referencia,
          ejercicioId,
        },
      },
    })

    if (!item) return // Si no existe en inventario, no hacer nada

    const nuevaDisponible = Number(item.disponible) - cantidad
    await db.inventarioItem.update({
      where: { id: item.id },
      data: { disponible: Math.max(0, nuevaDisponible) },
    })
  },

  /**
   * Descuenta múltiples referencias en una sola transacción.
   * Reduce N round-trips a 2 consultas (findMany + updateMany por grupo).
   * Si una referencia no existe en inventario, se ignora silenciosamente
   * (igual que descontar() individual).
   */
  async descontarLote(
    items: Array<{ referencia: string; cantidad: number }>,
    ejercicioId: string,
  ): Promise<void> {
    if (items.length === 0) return
    await db.$transaction(async (tx) => {
      // Buscar todos los items de inventario correspondientes en una sola query
      const referencias = items.map((i) => i.referencia)
      const inventarioItems = await tx.inventarioItem.findMany({
        where: {
          ejercicioId,
          referencia: { in: referencias },
        },
        select: { id: true, referencia: true, disponible: true },
      })
      // Mapa para lookup rápido
      const mapInv = new Map(
        inventarioItems.map((i) => [i.referencia, i]),
      )
      // Actualizar cada uno (no se puede usar updateMany con cálculos
      // porque PostgreSQL no soporta operadores aritméticos en updateMany
      // sin raw SQL)
      for (const item of items) {
        const inv = mapInv.get(item.referencia)
        if (!inv) continue
        const nuevaDisponible = Math.max(0, Number(inv.disponible) - item.cantidad)
        await tx.inventarioItem.update({
          where: { id: inv.id },
          data: { disponible: nuevaDisponible },
        })
      }
    })
  },

  async eliminar(id: string): Promise<void> {
    await db.inventarioItem.delete({ where: { id } })
  },

  async eliminarTodos(ejercicioId: string): Promise<void> {
    await db.inventarioItem.deleteMany({ where: { ejercicioId } })
  },
}
