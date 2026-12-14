// ===================================================================
// VIEWMODEL: Almacén - Vales de Salida
// ===================================================================
// Con modo offline: las mutaciones se encolan en IndexedDB si no hay
// conexión y se sincronizan automáticamente al recuperarla.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { EstadoDocumento } from '../../domain/types'
import { ejecutarOEncolar } from '../hooks/ejecutar-o-encolar'
import { rutaInterna } from '../../rutas'

const VALES_KEY = ['almacen', 'vales'] as const

export interface ValeListaItem {
  id: string
  fecha: string
  observaciones: string | null
  estado: EstadoDocumento
  asociadoAOferta: boolean
  cliente?: { id: string; nombre: string } | null
  entregadoA?: { id: string; nombre: string } | null
  solicitadoPor?: { id: string; nombre: string } | null
  elaboradoPor?: { id: string; nombre: string } | null
  aprobadoPor?: { id: string; nombre: string } | null
  obra: { id: string; nombre: string }
  objetoObra?: { id: string; nombre: string; numeroContrato: string; constructorContratado: string } | null
  usuario: { id: string; nombre: string }
  nombreResponsable: string
  totalMateriales: number
  // v1.41.0: sello «Última edición» (nombre + momento ISO; null si
  // el vale aún no ha sido abierto ni modificado con sello).
  nombreUltimaEdicion?: string | null
  ultimaEdicionEn?: string | null
  // Fallback de filas legadas: última actualización del vale.
  updatedAt?: string
}

export interface ValeDetalle extends ValeListaItem {
  materiales: Array<{
    id: string
    codigo: string
    descripcion: string
    um: string
    cantidad: number
    observaciones: string | null
  }>
}

export function useVales() {
  return useQuery({
    queryKey: VALES_KEY,
    queryFn: async () => {
      const res = await fetch(rutaInterna('/api/almacen/vales'), { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar vales')
      const data = await res.json()
      return data.vales as ValeListaItem[]
    },
  })
}

export function useVale(id: string | null) {
  return useQuery({
    queryKey: ['almacen', 'vales', id],
    queryFn: async () => {
      if (!id) return null
      const res = await fetch(rutaInterna(`/api/almacen/vales/${id}`))
      if (!res.ok) throw new Error('Error al cargar vale')
      const data = await res.json()
      return data.vale as ValeDetalle
    },
    enabled: !!id,
  })
}

export function useValesDisponibles() {
  return useQuery({
    queryKey: ['almacen', 'vales-disponibles'] as const,
    queryFn: async () => {
      const res = await fetch(rutaInterna('/api/almacen/vales-disponibles'), { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar vales disponibles')
      const data = await res.json()
      return data.vales as ValeListaItem[]
    },
  })
}

export function useCrearVale() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      fecha: string
      observaciones?: string
      clienteId?: string
      entregadoAId?: string
      solicitadoPorId?: string
      elaboradoPorId?: string
      aprobadoPorId?: string
      obraId: string
      objetoObraId?: string
    }) => {
      const result = await ejecutarOEncolar({
        url: '/api/almacen/vales',
        method: 'POST',
        body: input,
        descripcion: `Crear vale de salida`,
        modulo: 'vales',
      })
      return result.encolada ? null : (result.data as { vale: unknown }).vale
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: VALES_KEY })
    },
  })
}

export function useActualizarVale() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      fecha?: string
      observaciones?: string | null
      clienteId?: string | null
      entregadoAId?: string | null
      solicitadoPorId?: string | null
      elaboradoPorId?: string | null
      aprobadoPorId?: string | null
      objetoObraId?: string | null
      estado?: EstadoDocumento
    }) => {
      const { id, ...datos } = input
      const result = await ejecutarOEncolar({
        url: `/api/almacen/vales/${id}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar vale ${id}`,
        modulo: 'vales',
      })
      return result.encolada ? null : (result.data as { vale: unknown }).vale
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: VALES_KEY })
    },
  })
}

export function useEliminarVale() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await ejecutarOEncolar({
        url: `/api/almacen/vales/${id}`,
        method: 'DELETE',
        descripcion: `Eliminar vale ${id}`,
        modulo: 'vales',
      })
      return { ok: true }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: VALES_KEY })
    },
  })
}

// === Materiales ===

export function useAgregarMaterial(valeId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      codigo: string
      descripcion: string
      um: string
      cantidad: number
      observaciones?: string
    }) => {
      const result = await ejecutarOEncolar({
        url: `/api/almacen/vales/${valeId}/materiales`,
        method: 'POST',
        body: input,
        descripcion: `Agregar material "${input.descripcion}" al vale`,
        modulo: 'vales',
      })
      return result.encolada ? null : (result.data as { material: unknown }).material
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['almacen', 'vales', valeId] })
      qc.invalidateQueries({ queryKey: VALES_KEY })
    },
  })
}

export function useActualizarMaterial(valeId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      codigo?: string
      descripcion?: string
      um?: string
      cantidad?: number
      observaciones?: string | null
    }) => {
      const { id, ...datos } = input
      const result = await ejecutarOEncolar({
        url: `/api/almacen/vales/${valeId}/materiales/${id}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar material ${id}`,
        modulo: 'vales',
      })
      return result.encolada ? null : (result.data as { material: unknown }).material
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['almacen', 'vales', valeId] })
    },
  })
}

export function useEliminarMaterial(valeId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (materialId: string) => {
      await ejecutarOEncolar({
        url: `/api/almacen/vales/${valeId}/materiales/${materialId}`,
        method: 'DELETE',
        descripcion: `Eliminar material ${materialId}`,
        modulo: 'vales',
      })
      return { ok: true }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['almacen', 'vales', valeId] })
      qc.invalidateQueries({ queryKey: VALES_KEY })
    },
  })
}
