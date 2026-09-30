// ===================================================================
// VIEWMODEL: Facturas de Servicios (7 categorías)
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CategoriaFacturaServicio, EstadoDocumento } from '@/domain/types'
import { ejecutarOEncolar } from '@/presentation/hooks/ejecutar-o-encolar'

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
      const res = await fetch(url)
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
      const result = await ejecutarOEncolar({
        url: '/api/facturas-servicio',
        method: 'POST',
        body: input,
        descripcion: `Crear factura servicio ${input.categoria}`,
        modulo: 'facturas-servicio',
      })
      return result.encolada ? null : (result.data as { factura: unknown }).factura
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}

export function useEditarFacturaServicio() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      categoria: CategoriaFacturaServicio
      numeroFactura: string
      fecha: string
      monto: number
      observaciones?: string
      servicioId?: string
    }) => {
      const { id, ...datos } = input
      const result = await ejecutarOEncolar({
        url: `/api/facturas-servicio/${id}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Editar factura ${datos.numeroFactura}`,
        modulo: 'facturas-servicio',
      })
      return result.encolada ? null : (result.data as { factura: unknown }).factura
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}

export function useEliminarFacturaServicio() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await ejecutarOEncolar({
        url: `/api/facturas-servicio/${id}`,
        method: 'DELETE',
        descripcion: `Eliminar factura servicio ${id}`,
        modulo: 'facturas-servicio',
      })
      return { ok: true }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}
