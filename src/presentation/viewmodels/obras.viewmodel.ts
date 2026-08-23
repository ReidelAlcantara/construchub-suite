// ===================================================================
// VIEWMODEL: Obras
// ===================================================================
// Hook con TanStack Query para listar, crear, actualizar y eliminar
// obras. Las obras son globales (no se aíslan por ejercicio).
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

const OBRAS_KEY = ['obras'] as const

export interface ObraItem {
  id: string
  nombre: string
  instalacionHotelera: string
  cadenaHotelera: string
  habitacionesTotales: number
  usuarioId: string
  nombreResponsable: string
  totalObjetosEnEjercicio: number
  createdAt: string
  updatedAt: string
}

export interface PaginationMeta {
  total: number
  page: number
  pageSize: number
  totalPages: number
}

/**
 * Hook para listar obras con stats del ejercicio activo.
 * Devuelve todas las obras (sin paginar) para compatibilidad.
 */
export function useObras() {
  return useQuery({
    queryKey: OBRAS_KEY,
    queryFn: async () => {
      const res = await fetch('/api/obras')
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar obras')
      }
      const data = await res.json()
      return data.obras as Array<{
        id: string
        nombre: string
        instalacionHotelera: string
        cadenaHotelera: string
        habitacionesTotales: number
        usuarioId: string
        nombreResponsable: string
        totalObjetosEnEjercicio: number
        createdAt: string
        updatedAt: string
      }>
    },
  })
}

/**
 * Hook para crear una nueva obra.
 *
 * Si el usuario está offline, la operación se encola en IndexedDB
 * y se sincronizará automáticamente al recuperar conexión.
 * El hook devuelve `encolada: true` cuando esto ocurre.
 */
export function useCrearObra() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      nombre: string
      instalacionHotelera: string
      cadenaHotelera: string
      habitacionesTotales: number
    }) => {
      // === Verificar si estamos offline ===
      // Usamos navigator.onLine como detector (actualizado por el navegador)
      const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true

      if (!isOnline) {
        // Encolar en IndexedDB
        const { encolarOperacion } = await import('@/lib/offline-store')
        await encolarOperacion({
          url: '/api/obras',
          method: 'POST',
          body: JSON.stringify(input),
          descripcion: `Crear obra "${input.nombre}"`,
          modulo: 'obras',
        })
        // Refrescar contador de pendientes
        const { refreshContador } = await import('@/presentation/hooks/use-sync-manager')
        await refreshContador()
        // Devolver objeto "fantasma" para que el onSuccess se ejecute
        return { _encolada: true, nombre: input.nombre }
      }

      // === Modo online: fetch normal ===
      const res = await fetch('/api/obras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al crear obra')
      }
      return data.obra
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OBRAS_KEY, refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' })
    },
  })
}

/**
 * Hook para actualizar una obra.
 */
export function useActualizarObra() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      nombre?: string
      instalacionHotelera?: string
      cadenaHotelera?: string
      habitacionesTotales?: number
    }) => {
      const { id, ...datos } = input
      const res = await fetch(`/api/obras/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al actualizar obra')
      }
      return data.obra
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OBRAS_KEY, refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' })
    },
  })
}

/**
 * Hook para eliminar una obra (soft-delete).
 * Usa callback onSucess para que el componente pueda mostrar el toast
 * de "Deshacer" después de que la eliminación se confirme.
 */
export function useEliminarObra() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/obras/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al eliminar obra')
      }
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OBRAS_KEY, refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['objetos'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['expedientes'], refetchType: 'active' })
    },
  })
}

/**
 * Hook para restaurar una obra soft-deleted.
 * Se usa en el botón "Deshacer" del toast tras eliminar.
 */
export function useRestaurarObra() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/obras/${id}/restaurar`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al restaurar obra')
      }
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OBRAS_KEY, refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['objetos'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['expedientes'], refetchType: 'active' })
    },
  })
}

/**
 * Hook para listar obras con paginación server-side.
 * Útil cuando hay muchas obras en un ejercicio (>50).
 *
 * @example
 *   const { data, isLoading } = useObrasPaginado({ page: 1, pageSize: 20, busqueda: 'Hotel' })
 */
export function useObrasPaginado(params: {
  page?: number
  pageSize?: number
  busqueda?: string
  enabled?: boolean
}) {
  const { page = 1, pageSize = 20, busqueda = '', enabled = true } = params
  return useQuery({
    queryKey: ['obras-pag', page, pageSize, busqueda],
    queryFn: async () => {
      const urlParams = new URLSearchParams()
      urlParams.set('page', String(page))
      urlParams.set('pageSize', String(pageSize))
      if (busqueda) urlParams.set('q', busqueda)
      const res = await fetch(`/api/obras?${urlParams}`)
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar obras')
      }
      const data = await res.json()
      return {
        obras: data.obras as ObraItem[],
        pagination: data.pagination as PaginationMeta,
      }
    },
    enabled,
    placeholderData: (prev: { obras: ObraItem[]; pagination: PaginationMeta } | undefined) => prev,
  })
}
