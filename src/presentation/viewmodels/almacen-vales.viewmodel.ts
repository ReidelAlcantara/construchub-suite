// ===================================================================
// VIEWMODEL: Almacén - Vales de Salida
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { EstadoDocumento } from '@/domain/types'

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
      const res = await fetch('/api/almacen/vales', { cache: 'no-store' })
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
      const res = await fetch(`/api/almacen/vales/${id}`, { cache: 'no-store' })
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
      const res = await fetch('/api/almacen/vales-disponibles', { cache: 'no-store' })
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
      const res = await fetch('/api/almacen/vales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al crear vale')
      return data.vale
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
      const res = await fetch(`/api/almacen/vales/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al actualizar vale')
      return data.vale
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
      const res = await fetch(`/api/almacen/vales/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al eliminar vale')
      return data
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
      const res = await fetch(`/api/almacen/vales/${valeId}/materiales`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al agregar material')
      return data.material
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
      const res = await fetch(`/api/almacen/vales/${valeId}/materiales/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al actualizar material')
      return data.material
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
      const res = await fetch(`/api/almacen/vales/${valeId}/materiales/${materialId}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al eliminar material')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['almacen', 'vales', valeId] })
      qc.invalidateQueries({ queryKey: VALES_KEY })
    },
  })
}
