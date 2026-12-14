// ===================================================================
// VIEWMODEL: Áreas de Ejecución
// ===================================================================
// Hooks para gestionar el árbol jerárquico de áreas/sub-áreas y sus
// cantidades por tipo de trabajo.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AreaEjecucionDTO, AreaCantidadDTO } from '../../tipos/areas-ejecucion'
import { ejecutarOEncolar } from '../hooks/ejecutar-o-encolar'
import { rutaInterna } from '../../rutas'

const AREAS_KEY = ['areas-ejecucion'] as const

export type { AreaEjecucionDTO, AreaCantidadDTO }

export function useAreasEjecucion(objetoObraId: string | undefined) {
  return useQuery({
    queryKey: [...AREAS_KEY, objetoObraId],
    queryFn: async () => {
      const res = await fetch(
        rutaInterna(`/api/areas-ejecucion?objetoObraId=${objetoObraId}`),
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
        rutaInterna(`/api/areas-ejecucion/resumen?objetoObraId=${objetoObraId}`),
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
      const result = await ejecutarOEncolar({
        url: '/api/areas-ejecucion',
        method: 'POST',
        body: input,
        descripcion: `Crear área "${input.nombre}"`,
        modulo: 'areas-ejecucion',
      })
      return result.encolada ? null : (result.data as { area: AreaEjecucionDTO }).area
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
      const result = await ejecutarOEncolar({
        url: `/api/areas-ejecucion/${input.id}`,
        method: 'PATCH',
        body: input,
        descripcion: `Actualizar área ${input.nombre ?? input.id}`,
        modulo: 'areas-ejecucion',
      })
      return result.encolada ? null : (result.data as { area: AreaEjecucionDTO }).area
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
      await ejecutarOEncolar({
        url: `/api/areas-ejecucion/${id}`,
        method: 'DELETE',
        descripcion: `Eliminar área ${id}`,
        modulo: 'areas-ejecucion',
      })
      return { ok: true }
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
      const result = await ejecutarOEncolar({
        url: `/api/areas-ejecucion/${input.areaId}/cantidades`,
        method: 'POST',
        body: input,
        descripcion: `Agregar "${input.tipoTrabajo}" (${input.cantidad} ${input.unidad})`,
        modulo: 'areas-ejecucion',
      })
      return result.encolada ? null : (result.data as { cantidad: AreaCantidadDTO }).cantidad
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
      const result = await ejecutarOEncolar({
        url: `/api/areas-ejecucion/${areaId}/cantidades/${cantidadId}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar cantidad ${cantidadId}`,
        modulo: 'areas-ejecucion',
      })
      return result.encolada ? null : (result.data as { cantidad: AreaCantidadDTO }).cantidad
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
      await ejecutarOEncolar({
        url: `/api/areas-ejecucion/${input.areaId}/cantidades/${input.cantidadId}`,
        method: 'DELETE',
        descripcion: `Eliminar cantidad ${input.cantidadId}`,
        modulo: 'areas-ejecucion',
      })
      return { ok: true }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...AREAS_KEY, objetoObraId] })
    },
  })
}

// === Catálogo de unidades de medida ===

export const UNIDADES_MEDIDA = [
  'm²', 'm³', 'm', 'und', 'kg', 't', 'L', 'gal', 'h', 'jgo',
]
