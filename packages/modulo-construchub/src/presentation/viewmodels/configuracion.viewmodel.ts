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
import type { TipoConfiguracion } from '../../domain/types'
import { ejecutarOEncolar } from '../hooks/ejecutar-o-encolar'
import { rutaInterna } from '../../rutas'

const CONFIG_KEY = ['configuracion'] as const

export interface ConfiguracionItemViewModel {
  id: string
  tipo: TipoConfiguracion
  nombre: string
  nit: string | null
  factor: number | null
  descripcion: string | null
  activo: boolean
  ejercicioId: string | null  // null = item global compartido entre ejercicios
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
      const res = await fetch(rutaInterna('/api/configuracion'), { cache: 'no-store' })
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
      const res = await fetch(rutaInterna(`/api/configuracion?tipo=${tipo}`))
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
      const result = await ejecutarOEncolar({
        url: '/api/configuracion',
        method: 'POST',
        body: input,
        descripcion: `Crear item "${input.nombre}" (${input.tipo})`,
        modulo: 'configuracion',
      })
      return result.encolada ? null : (result.data as { item: unknown }).item
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CONFIG_KEY })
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
      const result = await ejecutarOEncolar({
        url: `/api/configuracion/${id}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar item ${input.nombre ?? id}`,
        modulo: 'configuracion',
      })
      return result.encolada ? null : (result.data as { item: unknown }).item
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
      await ejecutarOEncolar({
        url: `/api/configuracion/${id}`,
        method: 'DELETE',
        descripcion: `Eliminar item ${id}`,
        modulo: 'configuracion',
      })
      return { ok: true }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CONFIG_KEY })
      qc.invalidateQueries({ queryKey: ['configuracion'] })
    },
  })
}
