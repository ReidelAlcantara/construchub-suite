// ===================================================================
// VIEWMODEL: Áreas de Ejecución
// ===================================================================
// Hooks para gestionar el árbol jerárquico de áreas/sub-áreas y sus
// cantidades por tipo de trabajo.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AreaEjecucionDTO, AreaCantidadDTO } from '@/data/repositories/areas-ejecucion'

const AREAS_KEY = ['areas-ejecucion'] as const

export type { AreaEjecucionDTO, AreaCantidadDTO }

export function useAreasEjecucion(objetoObraId: string | undefined) {
  return useQuery({
    queryKey: [...AREAS_KEY, objetoObraId],
    queryFn: async () => {
      const res = await fetch(
        `/api/areas-ejecucion?objetoObraId=${objetoObraId}`,
        { cache: 'no-store' },
      )
      if (!res.ok) throw new Error('Error al cargar áreas')
      const data = await res.json()
      return data.areas as AreaEjecucionDTO[]
    },
    enabled: !!objetoObraId,
  })
}

export function useResumenAreas(objetoObraId: string | undefined) {
  return useQuery({
    queryKey: [...AREAS_KEY, 'resumen', objetoObraId],
    queryFn: async () => {
      const res = await fetch(
        `/api/areas-ejecucion/resumen?objetoObraId=${objetoObraId}`,
        { cache: 'no-store' },
      )
      if (!res.ok) throw new Error('Error al cargar resumen')
      const data = await res.json()
      return data.resumen as {
        tipoTrabajo: string
        unidad: string
        totalCantidad: number
        totalValor: number
        especialidad: string | null
      }[]
    },
    enabled: !!objetoObraId,
  })
}

// === Áreas ===

export function useCrearArea(objetoObraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      objetoObraId: string
      padreId?: string | null
      nombre: string
      tipo?: string
      descripcion?: string | null
    }) => {
      const res = await fetch('/api/areas-ejecucion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.area as AreaEjecucionDTO
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...AREAS_KEY, objetoObraId] })
    },
  })
}

export function useActualizarArea(objetoObraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      nombre?: string
      descripcion?: string | null
      orden?: number
    }) => {
      const res = await fetch(`/api/areas-ejecucion/${input.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.area as AreaEjecucionDTO
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...AREAS_KEY, objetoObraId] })
    },
  })
}

export function useEliminarArea(objetoObraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/areas-ejecucion/${id}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...AREAS_KEY, objetoObraId] })
    },
  })
}

// === Cantidades ===

export function useCrearCantidad(objetoObraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      areaId: string
      tipoTrabajo: string
      unidad: string
      cantidad: number
      especialidad?: string | null
      partidaCodigo?: string | null
      precioUnit?: number | null
      observaciones?: string | null
    }) => {
      const res = await fetch(`/api/areas-ejecucion/${input.areaId}/cantidades`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.cantidad as AreaCantidadDTO
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...AREAS_KEY, objetoObraId] })
    },
  })
}

export function useActualizarCantidad(objetoObraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      areaId: string
      cantidadId: string
      [key: string]: unknown
    }) => {
      const { areaId, cantidadId, ...datos } = input
      const res = await fetch(
        `/api/areas-ejecucion/${areaId}/cantidades/${cantidadId}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(datos),
        },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.cantidad as AreaCantidadDTO
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...AREAS_KEY, objetoObraId] })
    },
  })
}

export function useEliminarCantidad(objetoObraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { areaId: string; cantidadId: string }) => {
      const res = await fetch(
        `/api/areas-ejecucion/${input.areaId}/cantidades/${input.cantidadId}`,
        { method: 'DELETE' },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...AREAS_KEY, objetoObraId] })
    },
  })
}

// === Catálogo de tipos de trabajo más comunes ===

export const TIPOS_TRABAJO_SUGERIDOS: { value: string; unidad: string }[] = [
  { value: 'Piso', unidad: 'm²' },
  { value: 'Enchape paredes', unidad: 'm²' },
  { value: 'Pintura', unidad: 'm²' },
  { value: 'Cielo falso', unidad: 'm²' },
  { value: 'Carpintería', unidad: 'm²' },
  { value: 'Mampostería', unidad: 'm³' },
  { value: 'Hormigón', unidad: 'm³' },
  { value: 'Acero', unidad: 'kg' },
  { value: 'Excavación', unidad: 'm³' },
  { value: 'Relleno', unidad: 'm³' },
  { value: 'Instalación eléctrica', unidad: 'm' },
  { value: 'Tubería', unidad: 'm' },
  { value: 'Pozo', unidad: 'm' },
  { value: 'Cableado', unidad: 'm' },
  { value: 'Ventanas', unidad: 'und' },
  { value: 'Puertas', unidad: 'und' },
  { value: 'Sanitarios', unidad: 'und' },
  { value: 'Luminarias', unidad: 'und' },
]

export const UNIDADES_MEDIDA = [
  'm²', 'm³', 'm', 'und', 'kg', 't', 'L', 'gal', 'h', 'jgo',
]
