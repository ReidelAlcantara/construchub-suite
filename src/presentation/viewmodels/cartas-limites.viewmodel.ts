// ===================================================================
// VIEWMODEL: Cartas Límites por Especialidad
// ===================================================================
// Hooks de TanStack Query para gestionar cartas límite y sus ítems.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { EspecialidadCartaLimite, CartaLimiteDTO, CartaLimiteItemDTO } from '@/data/repositories/cartas-limites'

const CARTAS_KEY = ['cartas-limites'] as const

export type { EspecialidadCartaLimite, CartaLimiteDTO, CartaLimiteItemDTO }

export function useCartasLimites(objetoObraId: string | undefined) {
  return useQuery({
    queryKey: [...CARTAS_KEY, objetoObraId],
    queryFn: async () => {
      const res = await fetch(
        `/api/cartas-limites?objetoObraId=${objetoObraId}`,
        { cache: 'no-store' },
      )
      if (!res.ok) throw new Error('Error al cargar cartas límite')
      const data = await res.json()
      return data.cartas as CartaLimiteDTO[]
    },
    enabled: !!objetoObraId,
  })
}

export function useCrearCartaLimite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      objetoObraId: string
      especialidad: EspecialidadCartaLimite
      codigo: string
      titulo: string
      normaReferencia?: string
      moneda?: string
      fechaEmision?: string | null
      elaboradoPor?: string | null
      aprobadoPor?: string | null
      estado?: string
      observaciones?: string | null
    }) => {
      const res = await fetch('/api/cartas-limites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.carta as CartaLimiteDTO
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: [...CARTAS_KEY, variables.objetoObraId] })
    },
  })
}

export function useActualizarCartaLimite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      objetoObraId: string
      [key: string]: unknown
    }) => {
      const { id, objetoObraId, ...datos } = input
      const res = await fetch(`/api/cartas-limites/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.carta as CartaLimiteDTO
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: [...CARTAS_KEY, variables.objetoObraId] })
    },
  })
}

export function useEliminarCartaLimite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; objetoObraId: string }) => {
      const res = await fetch(`/api/cartas-limites/${input.id}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: [...CARTAS_KEY, variables.objetoObraId] })
    },
  })
}

// === Ítems ===

export function useCrearItemCarta(objetoObraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      cartaId: string
      codigo: string
      descripcion: string
      unidad: string
      cantidad: number
      precioUnit: number
      observaciones?: string | null
    }) => {
      const res = await fetch(`/api/cartas-limites/${input.cartaId}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.item as CartaLimiteItemDTO
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...CARTAS_KEY, objetoObraId] })
    },
  })
}

export function useActualizarItemCarta(objetoObraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      cartaId: string
      itemId: string
      [key: string]: unknown
    }) => {
      const { cartaId, itemId, ...datos } = input
      const res = await fetch(
        `/api/cartas-limites/${cartaId}/items/${itemId}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(datos),
        },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.item as CartaLimiteItemDTO
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...CARTAS_KEY, objetoObraId] })
    },
  })
}

export function useEliminarItemCarta(objetoObraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { cartaId: string; itemId: string }) => {
      const res = await fetch(
        `/api/cartas-limites/${input.cartaId}/items/${input.itemId}`,
        { method: 'DELETE' },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...CARTAS_KEY, objetoObraId] })
    },
  })
}

// === Catálogo de especialidades ===

export const ESPECIALIDADES_CARTA_LIMITE: {
  value: EspecialidadCartaLimite
  label: string
  descripcion: string
  codigo: string
  icon: string
}[] = [
  { value: 'ARQUITECTURA', label: 'Arquitectura', codigo: 'ARQ', descripcion: 'Acabados, divisiones, carpintería, pintura', icon: '🎨' },
  { value: 'ESTRUCTURAL', label: 'Estructural', codigo: 'EST', descripcion: 'Cimentación, estructura de hormigón o metálica', icon: '🏗️' },
  { value: 'ELECTRICA', label: 'Eléctrica', codigo: 'ELE', descripcion: 'Instalación eléctrica, iluminación, fuerza', icon: '⚡' },
  { value: 'HIDROSANITARIA', label: 'Hidrosanitaria', codigo: 'HID', descripcion: 'Acueducto, alcantarillado, fontanería', icon: '🚰' },
  { value: 'CLIMATIZACION', label: 'Climatización', codigo: 'CLI', descripcion: 'Aire acondicionado, refrigeración', icon: '❄️' },
  { value: 'VENTILACION', label: 'Ventilación', codigo: 'VEN', descripcion: 'Ventilación mecánica, extracción', icon: '💨' },
  { value: 'COMUNICACIONES', label: 'Comunicaciones', codigo: 'COM', descripcion: 'Datos, voz, video, seguridad electrónica', icon: '📡' },
  { value: 'GAS', label: 'Gas', codigo: 'GAS', descripcion: 'Instalación de gas combustible', icon: '🔥' },
  { value: 'URBANISMO', label: 'Urbanismo', codigo: 'URB', descripcion: 'Pavimentos, áreas exteriores, paisajismo', icon: '🌳' },
  { value: 'ESPECIAL', label: 'Especial', codigo: 'ESP', descripcion: 'Otra especialidad no listada', icon: '⚙️' },
]
