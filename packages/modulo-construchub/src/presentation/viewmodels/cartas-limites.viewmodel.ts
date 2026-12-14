// ===================================================================
// VIEWMODEL: Cartas Límites por Especialidad
// ===================================================================
// Hooks de TanStack Query para gestionar cartas límite y sus ítems.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { EspecialidadCartaLimite, CartaLimiteDTO, CartaLimiteItemDTO } from '../../tipos/cartas-limites'
import { ejecutarOEncolar } from '../hooks/ejecutar-o-encolar'
import { rutaInterna } from '../../rutas'

const CARTAS_KEY = ['cartas-limites'] as const

export type { EspecialidadCartaLimite, CartaLimiteDTO, CartaLimiteItemDTO }

export function useCartasLimites(objetoObraId: string | undefined) {
  return useQuery({
    queryKey: [...CARTAS_KEY, objetoObraId],
    queryFn: async () => {
      const res = await fetch(
        rutaInterna(`/api/cartas-limites?objetoObraId=${objetoObraId}`),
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
      const result = await ejecutarOEncolar({
        url: '/api/cartas-limites',
        method: 'POST',
        body: input,
        descripcion: `Crear carta límite ${input.especialidad}`,
        modulo: 'cartas-limites',
      })
      return result.encolada ? null : (result.data as { carta: CartaLimiteDTO }).carta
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
      void objetoObraId // solo se usa en onSuccess
      const result = await ejecutarOEncolar({
        url: `/api/cartas-limites/${id}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar carta límite ${id}`,
        modulo: 'cartas-limites',
      })
      return result.encolada ? null : (result.data as { carta: CartaLimiteDTO }).carta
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
      await ejecutarOEncolar({
        url: `/api/cartas-limites/${input.id}`,
        method: 'DELETE',
        descripcion: `Eliminar carta límite ${input.id}`,
        modulo: 'cartas-limites',
      })
      return { ok: true }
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
      const result = await ejecutarOEncolar({
        url: `/api/cartas-limites/${input.cartaId}/items`,
        method: 'POST',
        body: input,
        descripcion: `Agregar ítem "${input.descripcion}" a la carta`,
        modulo: 'cartas-limites',
      })
      return result.encolada ? null : (result.data as { item: CartaLimiteItemDTO }).item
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
      const result = await ejecutarOEncolar({
        url: `/api/cartas-limites/${cartaId}/items/${itemId}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar ítem ${itemId}`,
        modulo: 'cartas-limites',
      })
      return result.encolada ? null : (result.data as { item: CartaLimiteItemDTO }).item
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
      await ejecutarOEncolar({
        url: `/api/cartas-limites/${input.cartaId}/items/${input.itemId}`,
        method: 'DELETE',
        descripcion: `Eliminar ítem ${input.itemId}`,
        modulo: 'cartas-limites',
      })
      return { ok: true }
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
