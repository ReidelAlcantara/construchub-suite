// ===================================================================
// VIEWMODEL: Almacén - Ofertas y Facturas Comerciales
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { EstadoDocumento } from '../../domain/types'
import { ejecutarOEncolar } from '../hooks/ejecutar-o-encolar'
import { rutaInterna } from '../../rutas'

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
      const res = await fetch(rutaInterna('/api/almacen/ofertas'), { cache: 'no-store' })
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
      const res = await fetch(rutaInterna('/api/almacen/ofertas-disponibles'), { cache: 'no-store' })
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
      const result = await ejecutarOEncolar({
        url: '/api/almacen/ofertas',
        method: 'POST',
        body: input,
        descripcion: `Crear oferta comercial`,
        modulo: 'ofertas',
      })
      return result.encolada ? null : (result.data as { oferta: unknown }).oferta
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
      const result = await ejecutarOEncolar({
        url: `/api/almacen/ofertas/${id}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar oferta ${id}`,
        modulo: 'ofertas',
      })
      return result.encolada ? null : (result.data as { oferta: unknown }).oferta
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
      await ejecutarOEncolar({
        url: `/api/almacen/ofertas/${id}`,
        method: 'DELETE',
        descripcion: `Eliminar oferta ${id}`,
        modulo: 'ofertas',
      })
      return { ok: true }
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
      const res = await fetch(rutaInterna('/api/almacen/facturas'), { cache: 'no-store' })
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
      const result = await ejecutarOEncolar({
        url: '/api/almacen/facturas',
        method: 'POST',
        body: input,
        descripcion: `Crear factura comercial`,
        modulo: 'facturas',
      })
      return result.encolada ? null : (result.data as { factura: unknown }).factura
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
      const result = await ejecutarOEncolar({
        url: `/api/almacen/facturas/${id}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar factura ${id}`,
        modulo: 'facturas',
      })
      return result.encolada ? null : (result.data as { factura: unknown }).factura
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
      await ejecutarOEncolar({
        url: `/api/almacen/facturas/${id}`,
        method: 'DELETE',
        descripcion: `Eliminar factura ${id}`,
        modulo: 'facturas',
      })
      return { ok: true }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FACTURAS_KEY })
      qc.invalidateQueries({ queryKey: ['almacen', 'ofertas-disponibles'] })
      qc.invalidateQueries({ queryKey: ['almacen', 'ofertas'] })
    },
  })
}
