// ===================================================================
// CAPA DE DATOS - Repositorio de Habitaciones Fuera de Orden (v1.42.0)
// ===================================================================
// Registro de habitaciones fuera de orden a nivel de OBRA (el total
// de habitaciones vive en la propia obra). Las habitaciones NO se
// aíslan por ejercicio: son el estado actual del inmueble y su
// historial de recuperos se conserva para referencia.
//
// API pública:
//   listarPorObra(obraId)            → todos los registros (activos +
//                                      recuperados, excluye soft-deleted)
//   listarActivasPorObra(obraId)     → solo las que siguen fuera de orden
//   crear(input)                     → registra una habitación/grupo
//   actualizar(id, input)            → edición completa del registro
//   marcarRecuperada(id)             → volvió a servicio (pone recuperadaEn)
//   reabrir(id)                      → volvió a estar fuera de orden
//   eliminar(id)                     → soft-delete (auditoría)
// ===================================================================

import { db } from '@gestion/lib/db'
import type {
  HabitacionFueraOrden,
  HabitacionFueraOrdenConUsuario,
  ResponsabilidadHabitacion,
} from '@suite/modulo-construchub/domain/types'

function mapHabitacion(p: {
  id: string
  obraId: string
  habitacion: string
  cantidad: number
  motivo: string
  responsable: string
  fechaFueraOrden: Date
  recuperadaEn: Date | null
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}): HabitacionFueraOrden {
  return {
    id: p.id,
    obraId: p.obraId,
    habitacion: p.habitacion,
    cantidad: p.cantidad,
    motivo: p.motivo,
    responsable: p.responsable as ResponsabilidadHabitacion,
    fechaFueraOrden: p.fechaFueraOrden,
    recuperadaEn: p.recuperadaEn,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

const includeUsuario = {
  usuario: { select: { nombre: true } },
}

export const habitacionFueraOrdenRepository = {
  /** Todos los registros de la obra (activos + recuperados). */
  async listarPorObra(obraId: string): Promise<HabitacionFueraOrdenConUsuario[]> {
    const items = await db.habitacionFueraOrden.findMany({
      where: { obraId, deletedAt: null },
      orderBy: [
        // Primero las que siguen fuera de orden (más antiguas primero),
        // luego las recuperadas (más recientes primero).
        { recuperadaEn: 'asc' },
        { fechaFueraOrden: 'asc' },
      ],
      include: includeUsuario,
    })
    return items.map((p) => ({
      ...mapHabitacion(p),
      nombreUsuario: p.usuario.nombre,
    }))
  },

  /** Solo las que SIGUEN fuera de orden (recuperadaEn null). */
  async listarActivasPorObra(obraId: string): Promise<HabitacionFueraOrdenConUsuario[]> {
    const items = await db.habitacionFueraOrden.findMany({
      where: { obraId, recuperadaEn: null, deletedAt: null },
      orderBy: { fechaFueraOrden: 'asc' },
      include: includeUsuario,
    })
    return items.map((p) => ({
      ...mapHabitacion(p),
      nombreUsuario: p.usuario.nombre,
    }))
  },

  async obtenerPorId(id: string): Promise<HabitacionFueraOrden | null> {
    const item = await db.habitacionFueraOrden.findFirst({
      where: { id, deletedAt: null },
    })
    return item ? mapHabitacion(item) : null
  },

  async crear(input: {
    obraId: string
    habitacion: string
    cantidad: number
    motivo: string
    responsable: ResponsabilidadHabitacion
    fechaFueraOrden?: Date
    usuarioId: string
  }): Promise<HabitacionFueraOrdenConUsuario> {
    const nuevo = await db.habitacionFueraOrden.create({
      data: {
        obraId: input.obraId,
        habitacion: input.habitacion,
        cantidad: input.cantidad,
        motivo: input.motivo,
        responsable: input.responsable,
        fechaFueraOrden: input.fechaFueraOrden ?? new Date(),
        usuarioId: input.usuarioId,
      },
      include: includeUsuario,
    })
    return { ...mapHabitacion(nuevo), nombreUsuario: nuevo.usuario.nombre }
  },

  /**
   * Edición completa: cualquier combinación de campos. Si el registro
   * estaba recuperado y se edita, sigue recuperado (usar reabrir para
   * devolverlo a servicio-fuera-de-orden).
   */
  async actualizar(
    id: string,
    input: Partial<{
      habitacion: string
      cantidad: number
      motivo: string
      responsable: ResponsabilidadHabitacion
      fechaFueraOrden: Date
    }>,
  ): Promise<HabitacionFueraOrdenConUsuario> {
    const actualizado = await db.habitacionFueraOrden.update({
      where: { id },
      data: input,
      include: includeUsuario,
    })
    return { ...mapHabitacion(actualizado), nombreUsuario: actualizado.usuario.nombre }
  },

  /** La habitación volvió a servicio: fija la fecha de recupero. */
  async marcarRecuperada(id: string): Promise<HabitacionFueraOrdenConUsuario> {
    const actualizado = await db.habitacionFueraOrden.update({
      where: { id },
      data: { recuperadaEn: new Date() },
      include: includeUsuario,
    })
    return { ...mapHabitacion(actualizado), nombreUsuario: actualizado.usuario.nombre }
  },

  /** Reabre un registro recuperado (volvió a quedar fuera de orden). */
  async reabrir(id: string): Promise<HabitacionFueraOrdenConUsuario> {
    const actualizado = await db.habitacionFueraOrden.update({
      where: { id },
      data: { recuperadaEn: null },
      include: includeUsuario,
    })
    return { ...mapHabitacion(actualizado), nombreUsuario: actualizado.usuario.nombre }
  },

  /** Soft-delete: se conserva para auditoría. */
  async eliminar(id: string): Promise<void> {
    await db.habitacionFueraOrden.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  },

  /** Σ cantidad de los registros ACTIVOS de la obra. */
  async contarActivas(obraId: string): Promise<number> {
    const rows = await db.habitacionFueraOrden.findMany({
      where: { obraId, recuperadaEn: null, deletedAt: null },
      select: { cantidad: true },
    })
    return rows.reduce((sum, h) => sum + h.cantidad, 0)
  },
}
