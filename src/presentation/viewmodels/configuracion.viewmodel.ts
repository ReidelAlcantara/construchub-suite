// ===================================================================
// VIEWMODEL: Configuración (listas desplegables)
// ===================================================================
// Hook con TanStack Query para listar, crear, actualizar y eliminar
// items de configuración. Cada item pertenece a un tipo
// (CONSTRUCTOR, CLIENTE, ELABORADO_POR, etc.) y está aislado por
// ejercicio contable.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { TipoConfiguracion } from '@/domain/types'

const CONFIG_KEY = ['configuracion'] as const

export interface ConfiguracionItemViewModel {
  id: string
  tipo: TipoConfiguracion
  nombre: string
  nit: string | null
  factor: number | null
  descripcion: string | null
  activo: boolean
  ejercicioId: string
  usuarioId: string
  createdAt: string
  updatedAt: string
}

/**
 * Hook para listar TODOS los items del ejercicio activo.
 * Para filtrar por tipo, usar useConfiguracionPorTipo.
 */
export function useConfiguracion() {
  return useQuery({
    queryKey: CONFIG_KEY,
    queryFn: async () => {
      const res = await fetch('/api/configuracion', { cache: 'no-store' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar configuración')
      }
      const data = await res.json()
      return data.items as ConfiguracionItemViewModel[]
    },
  })
}

/**
 * Hook para listar items activos de un tipo específico.
 * Útil para poblar dropdowns en formularios.
 */
export function useConfiguracionPorTipo(tipo: TipoConfiguracion) {
  return useQuery({
    queryKey: ['configuracion', tipo] as const,
    queryFn: async () => {
      const res = await fetch(`/api/configuracion?tipo=${tipo}`, { cache: 'no-store' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar items')
      }
      const data = await res.json()
      return data.items as Array<{
        id: string
        nombre: string
        nit: string | null
        factor: number | null
        descripcion: string | null
      }>
    },
  })
}

/**
 * Hook para crear un nuevo item de configuración.
 */
export function useCrearConfiguracion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      tipo: TipoConfiguracion
      nombre: string
      nit?: string | null
      factor?: number | null
      descripcion?: string
    }) => {
      const res = await fetch('/api/configuracion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al crear item')
      }
      return data.item
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CONFIG_KEY })
      // Invalidar también los queries por tipo (cualquier tipo pudo cambiar).
      qc.invalidateQueries({ queryKey: ['configuracion'] })
    },
  })
}

/**
 * Hook para actualizar un item.
 */
export function useActualizarConfiguracion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      nombre?: string
      nit?: string | null
      factor?: number | null
      descripcion?: string | null
      activo?: boolean
    }) => {
      const { id, ...datos } = input
      const res = await fetch(`/api/configuracion/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al actualizar item')
      }
      return data.item
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CONFIG_KEY })
      qc.invalidateQueries({ queryKey: ['configuracion'] })
    },
  })
}

/**
 * Hook para eliminar un item.
 */
export function useEliminarConfiguracion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/configuracion/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al eliminar item')
      }
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CONFIG_KEY })
      qc.invalidateQueries({ queryKey: ['configuracion'] })
    },
  })
}
