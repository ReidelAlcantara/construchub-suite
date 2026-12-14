// ===================================================================
// VIEWMODEL: Habitaciones Fuera de Orden (nivel de obra, v1.42.0)
// ===================================================================
// Hooks con TanStack Query para listar, crear, editar, recuperar,
// reabrir y eliminar registros de habitaciones fuera de orden.
//
// Cada registro: habitación (o grupo), cantidad, motivo, responsable
// (cadena hotelera vs. entidad inversionista) y fechas de baja /
// recupero. Pensado para edición fácil: el mismo diálogo sirve para
// alta y edición, y hay acciones rápidas de recuperar / reabrir.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ResponsabilidadHabitacion } from '../../domain/types'
import { ejecutarOEncolar } from '../hooks/ejecutar-o-encolar'
import { rutaInterna } from '../../rutas'

const KEY = (obraId: string) => ['habitaciones-fuera-orden', obraId] as const

export interface HabitacionFueraOrdenItem {
  id: string
  obraId: string
  habitacion: string
  cantidad: number
  motivo: string
  responsable: ResponsabilidadHabitacion
  fechaFueraOrden: string
  recuperadaEn: string | null
  usuarioId: string
  nombreUsuario: string
  createdAt: string
  updatedAt: string
}

export function useHabitacionesFueraOrden(obraId: string | null) {
  return useQuery({
    queryKey: KEY(obraId ?? ''),
    queryFn: async () => {
      if (!obraId) return []
      const res = await fetch(
        rutaInterna(`/api/obras/${obraId}/habitaciones-fuera-orden`),
        { cache: 'no-store' },
      )
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar habitaciones')
      }
      const data = await res.json()
      return data.habitaciones as HabitacionFueraOrdenItem[]
    },
    enabled: !!obraId,
  })
}

export interface HabitacionInput {
  habitacion: string
  cantidad: number
  motivo: string
  responsable: ResponsabilidadHabitacion
  fechaFueraOrden: string
}

export function useCrearHabitacionFueraOrden(obraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: HabitacionInput) => {
      const result = await ejecutarOEncolar({
        url: `/api/obras/${obraId}/habitaciones-fuera-orden`,
        method: 'POST',
        body: {
          habitacion: input.habitacion,
          cantidad: input.cantidad,
          motivo: input.motivo,
          responsable: input.responsable,
          fechaFueraOrden: input.fechaFueraOrden || undefined,
        },
        descripcion: `Registrar habitación ${input.habitacion} fuera de orden`,
        modulo: 'obras',
      })
      return result.encolada
        ? null
        : (result.data as { habitacion: unknown }).habitacion
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY(obraId), refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
    },
  })
}

export function useEditarHabitacionFueraOrden(obraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: HabitacionInput & { id: string }) => {
      const { id, ...datos } = input
      const result = await ejecutarOEncolar({
        url: `/api/obras/${obraId}/habitaciones-fuera-orden/${id}`,
        method: 'PATCH',
        body: {
          habitacion: datos.habitacion,
          cantidad: datos.cantidad,
          motivo: datos.motivo,
          responsable: datos.responsable,
          fechaFueraOrden: datos.fechaFueraOrden || undefined,
        },
        descripcion: `Actualizar habitación ${datos.habitacion}`,
        modulo: 'obras',
      })
      return result.encolada
        ? null
        : (result.data as { habitacion: unknown }).habitacion
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY(obraId), refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
    },
  })
}

/** Marca la habitación como recuperada (volvió a servicio). */
export function useRecuperarHabitacion(obraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await ejecutarOEncolar({
        url: `/api/obras/${obraId}/habitaciones-fuera-orden/${id}`,
        method: 'PATCH',
        body: { recuperar: true },
        descripcion: `Marcar habitación recuperada (${id})`,
        modulo: 'obras',
      })
      return result.encolada
        ? null
        : (result.data as { habitacion: unknown }).habitacion
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY(obraId), refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
    },
  })
}

/** Reabre una habitación recuperada (volvió a quedar fuera de orden). */
export function useReabrirHabitacion(obraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await ejecutarOEncolar({
        url: `/api/obras/${obraId}/habitaciones-fuera-orden/${id}`,
        method: 'PATCH',
        body: { reabrir: true },
        descripcion: `Reabrir habitación fuera de orden (${id})`,
        modulo: 'obras',
      })
      return result.encolada
        ? null
        : (result.data as { habitacion: unknown }).habitacion
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY(obraId), refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
    },
  })
}

export function useEliminarHabitacion(obraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await ejecutarOEncolar({
        url: `/api/obras/${obraId}/habitaciones-fuera-orden/${id}`,
        method: 'DELETE',
        descripcion: `Eliminar habitación fuera de orden (${id})`,
        modulo: 'obras',
      })
      return { ok: true }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY(obraId), refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
    },
  })
}
