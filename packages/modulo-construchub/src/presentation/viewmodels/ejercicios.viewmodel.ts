// ===================================================================
// VIEWMODEL: Ejercicios Contables
// ===================================================================
// Gestiona la lista de ejercicios y la activación de un ejercicio.
// El ejercicio activo determina qué datos se muestran (aislamiento
// de datos por año).
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { rutaInterna } from '../../rutas'

const EJERCICIOS_KEY = ['ejercicios'] as const

/**
 * Hook para listar ejercicios contables.
 */
export function useEjercicios() {
  return useQuery({
    queryKey: EJERCICIOS_KEY,
    queryFn: async () => {
      const res = await fetch(rutaInterna('/api/ejercicios'), { cache: 'no-store' })
      if (!res.ok) {
        throw new Error('Error al cargar ejercicios')
      }
      const data = await res.json()
      return data.ejercicios as Array<{
        id: string
        anio: number
        nombre: string
        activo: boolean
        cerrado: boolean
      }>
    },
  })
}

/**
 * Hook para crear un nuevo ejercicio contable.
 */
export function useCrearEjercicio() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { anio: number; nombre?: string }) => {
      const res = await fetch(rutaInterna('/api/ejercicios'), { cache: 'no-store', 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al crear ejercicio')
      }
      return data.ejercicio
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EJERCICIOS_KEY })
    },
  })
}

/**
 * Hook para activar un ejercicio contable.
 */
export function useActivarEjercicio() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(rutaInterna(`/api/ejercicios/${id}/activar`), { cache: 'no-store',  method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al activar ejercicio')
      }
      return data.ejercicio
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EJERCICIOS_KEY, refetchType: 'active' })
    },
  })
}

export function useCerrarEjercicio() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(rutaInterna(`/api/ejercicios/${id}/cerrar`), { cache: 'no-store',  method: 'POST' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cerrar')
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EJERCICIOS_KEY, refetchType: 'active' })
    },
  })
}

export function useReabrirEjercicio() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(rutaInterna(`/api/ejercicios/${id}/reabrir`), { cache: 'no-store',  method: 'POST' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al reabrir')
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EJERCICIOS_KEY, refetchType: 'active' })
    },
  })
}

export function useEliminarEjercicio() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(rutaInterna(`/api/ejercicios/${id}`), { cache: 'no-store',  method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al eliminar')
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EJERCICIOS_KEY, refetchType: 'active' })
    },
  })
}
