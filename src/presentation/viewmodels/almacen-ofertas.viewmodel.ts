// ===================================================================
// VIEWMODEL: Almacén - Ofertas y Facturas Comerciales
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { EstadoDocumento } from '@/domain/types'

// === Ofertas Comerciales ===

const OFERTAS_KEY = ['almacen', 'ofertas'] as const

export interface OfertaListaItem {
  id: string
  fecha: string
  observaciones: string | null
  estado: EstadoDocumento
  asociadoAFactura: boolean
  vale?: { id: string; fecha: string } | null
  cliente?: { id: string; nombre: string } | null
  elaboradoPor?: { id: string; nombre: string } | null
  aprobadoPor?: { id: string; nombre: string } | null
  obra: { id: string; nombre: string }
  objetoObra?: { id: string; nombre: string; numeroContrato: string; constructorContratado: string } | null
  usuario: { id: string; nombre: string }
  nombreResponsable: string
}

export function useOfertas() {
  return useQuery({
    queryKey: OFERTAS_KEY,
    queryFn: async () => {
      const res = await fetch('/api/almacen/ofertas', { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar ofertas')
      const data = await res.json()
      return data.ofertas as OfertaListaItem[]
    },
  })
}

export function useOfertasDisponibles() {
  return useQuery({
    queryKey: ['almacen', 'ofertas-disponibles'] as const,
    queryFn: async () => {
      const res = await fetch('/api/almacen/ofertas-disponibles', { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar ofertas disponibles')
      const data = await res.json()
      return data.ofertas as OfertaListaItem[]
    },
  })
}

export function useCrearOferta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      fecha: string
      observaciones?: string
      valeId: string
      clienteId?: string
      elaboradoPorId?: string
      aprobadoPorId?: string
      obraId: string
      objetoObraId?: string
    }) => {
      const res = await fetch('/api/almacen/ofertas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al crear oferta')
      return data.oferta
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OFERTAS_KEY })
      qc.invalidateQueries({ queryKey: ['almacen', 'vales-disponibles'] })
      qc.invalidateQueries({ queryKey: ['almacen', 'vales'] })
    },
  })
}

export function useActualizarOferta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      fecha?: string
      observaciones?: string | null
      clienteId?: string | null
      elaboradoPorId?: string | null
      aprobadoPorId?: string | null
      objetoObraId?: string | null
      estado?: EstadoDocumento
    }) => {
      const { id, ...datos } = input
      const res = await fetch(`/api/almacen/ofertas/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al actualizar oferta')
      return data.oferta
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OFERTAS_KEY })
    },
  })
}

export function useEliminarOferta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/almacen/ofertas/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al eliminar oferta')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OFERTAS_KEY })
      qc.invalidateQueries({ queryKey: ['almacen', 'vales-disponibles'] })
      qc.invalidateQueries({ queryKey: ['almacen', 'vales'] })
    },
  })
}

// === Facturas Comerciales ===

const FACTURAS_KEY = ['almacen', 'facturas'] as const

export interface FacturaListaItem {
  id: string
  fecha: string
  observaciones: string | null
  estado: EstadoDocumento
  oferta?: { id: string; fecha: string } | null
  cliente?: { id: string; nombre: string } | null
  elaboradoPor?: { id: string; nombre: string } | null
  aprobadoPor?: { id: string; nombre: string } | null
  obra: { id: string; nombre: string }
  objetoObra?: { id: string; nombre: string; numeroContrato: string; constructorContratado: string } | null
  usuario: { id: string; nombre: string }
  nombreResponsable: string
}

export function useFacturas() {
  return useQuery({
    queryKey: FACTURAS_KEY,
    queryFn: async () => {
      const res = await fetch('/api/almacen/facturas', { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar facturas')
      const data = await res.json()
      return data.facturas as FacturaListaItem[]
    },
  })
}

export function useCrearFactura() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      fecha: string
      observaciones?: string
      ofertaId: string
      clienteId?: string
      elaboradoPorId?: string
      aprobadoPorId?: string
      obraId: string
      objetoObraId?: string
    }) => {
      const res = await fetch('/api/almacen/facturas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al crear factura')
      return data.factura
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FACTURAS_KEY })
      qc.invalidateQueries({ queryKey: ['almacen', 'ofertas-disponibles'] })
      qc.invalidateQueries({ queryKey: ['almacen', 'ofertas'] })
    },
  })
}

export function useActualizarFactura() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      fecha?: string
      observaciones?: string | null
      clienteId?: string | null
      elaboradoPorId?: string | null
      aprobadoPorId?: string | null
      objetoObraId?: string | null
      estado?: EstadoDocumento
    }) => {
      const { id, ...datos } = input
      const res = await fetch(`/api/almacen/facturas/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al actualizar factura')
      return data.factura
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FACTURAS_KEY })
    },
  })
}

export function useEliminarFactura() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/almacen/facturas/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al eliminar factura')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FACTURAS_KEY })
      qc.invalidateQueries({ queryKey: ['almacen', 'ofertas-disponibles'] })
      qc.invalidateQueries({ queryKey: ['almacen', 'ofertas'] })
    },
  })
}
