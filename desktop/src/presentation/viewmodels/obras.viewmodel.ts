// ===================================================================
// VIEWMODEL: Obras
// ===================================================================
// Hook con TanStack Query para listar, crear, actualizar y eliminar
// obras. Las obras son globales (no se aíslan por ejercicio).
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ejecutarOEncolar } from '@/presentation/hooks/ejecutar-o-encolar'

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
  // Cronograma de ejecución (v1.19.0). Las fechas llegan como ISO
  // string desde la API; el estado se calcula en el cliente con
  // domain/cronograma.ts (calcularEstadoCronograma).
  fechaInicio: string | null
  fechaFin: string | null
  terminada: boolean
  fechaFinReal: string | null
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
      const res = await fetch('/api/obras', { cache: 'no-store' })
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
        fechaInicio: string | null
        fechaFin: string | null
        terminada: boolean
        fechaFinReal: string | null
      }>
    },
  })
}

/**
 * Hook para crear una nueva obra.
 *
 * Si el usuario está offline, la operación se encola en IndexedDB
 * y se sincronizará automáticamente al recuperar conexión.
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
      const result = await ejecutarOEncolar({
        url: '/api/obras',
        method: 'POST',
        body: input,
        descripcion: `Crear obra "${input.nombre}"`,
        modulo: 'obras',
      })
      return result.encolada ? null : (result.data as { obra: unknown }).obra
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
      const result = await ejecutarOEncolar({
        url: `/api/obras/${id}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar obra ${input.nombre ?? id}`,
        modulo: 'obras',
      })
      return result.encolada ? null : (result.data as { obra: unknown }).obra
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OBRAS_KEY, refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' })
    },
  })
}

/**
 * Hook para actualizar el cronograma de ejecución de una obra
 * (v1.19.0): plazo (fechaInicio/fechaFin) y marcador de terminada
 * con su fecha real de terminación.
 *
 * Si el usuario está offline, la operación se encola en IndexedDB
 * y se sincronizará automáticamente al recuperar conexión.
 */
export function useActualizarCronograma() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      fechaInicio?: string | null
      fechaFin?: string | null
      terminada?: boolean
      fechaFinReal?: string | null
    }) => {
      const { id, ...datos } = input
      // Descripción legible para el toast de la cola offline.
      const descripcion =
        datos.terminada === true
          ? 'Marcar obra como terminada'
          : datos.terminada === false
            ? 'Reabrir obra (quitar marca de terminada)'
            : 'Actualizar cronograma de la obra (plazo de ejecución)'
      const result = await ejecutarOEncolar({
        url: `/api/obras/${id}/cronograma`,
        method: 'PATCH',
        body: datos,
        descripcion,
        modulo: 'obras',
      })
      return result.encolada ? null : (result.data as { obra: unknown }).obra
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
      await ejecutarOEncolar({
        url: `/api/obras/${id}`,
        method: 'DELETE',
        descripcion: `Eliminar obra ${id}`,
        modulo: 'obras',
      })
      return { ok: true }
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
      await ejecutarOEncolar({
        url: `/api/obras/${id}/restaurar`,
        method: 'POST',
        descripcion: `Restaurar obra ${id}`,
        modulo: 'obras',
      })
      return { ok: true }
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
