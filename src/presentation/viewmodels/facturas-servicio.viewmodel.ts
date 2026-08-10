// ===================================================================
// VIEWMODEL: Facturas de Servicios (7 categorías)
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CategoriaFacturaServicio, EstadoDocumento } from '@/domain/types'

const KEY = ['facturas-servicio'] as const

export interface FacturaServicioItem {
  id: string
  categoria: CategoriaFacturaServicio
  numeroFactura: string
  fecha: string
  monto: number
  observaciones: string | null
  servicioId: string | null
  estado: EstadoDocumento
  servicio?: { id: string; nombre: string } | null
  usuario: { id: string; nombre: string }
  nombreResponsable: string
}

export function useFacturasServicio(categoria?: CategoriaFacturaServicio) {
  return useQuery({
    queryKey: categoria ? ['facturas-servicio', categoria] : KEY,
    queryFn: async () => {
      const url = categoria
        ? `/api/facturas-servicio?categoria=${categoria}`
        : '/api/facturas-servicio'
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar facturas')
      const data = await res.json()
      return data.facturas as FacturaServicioItem[]
    },
  })
}

export function useCrearFacturaServicio() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      categoria: CategoriaFacturaServicio
      numeroFactura: string
      fecha: string
      monto: number
      observaciones?: string
      servicioId?: string
    }) => {
      const res = await fetch('/api/facturas-servicio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.factura
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}

export function useEliminarFacturaServicio() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/facturas-servicio/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}
