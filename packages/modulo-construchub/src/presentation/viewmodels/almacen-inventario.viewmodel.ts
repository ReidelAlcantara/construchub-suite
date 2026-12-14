// ===================================================================
// VIEWMODEL: Inventario del almacén
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { InventarioItem } from '../../domain/types'
import { rutaInterna } from '../../rutas'

const INVENTARIO_KEY = ['almacen', 'inventario'] as const

export function useInventario() {
  return useQuery({
    queryKey: INVENTARIO_KEY,
    queryFn: async () => {
      const res = await fetch(rutaInterna('/api/almacen/inventario'), { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar inventario')
      const data = await res.json()
      return data.items as InventarioItem[]
    },
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function useBuscarInventario(query: string) {
  return useQuery({
    queryKey: ['almacen', 'inventario', 'buscar', query],
    queryFn: async () => {
      if (!query.trim()) return []
      const res = await fetch(rutaInterna(`/api/almacen/inventario?q=${encodeURIComponent(query)}`))
      if (!res.ok) throw new Error('Error al buscar')
      const data = await res.json()
      return data.items as InventarioItem[]
    },
    enabled: query.trim().length >= 2,
  })
}

export function useImportarInventario() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (archivo: File) => {
      const formData = new FormData()
      formData.append('archivo', archivo)
      const res = await fetch(rutaInterna('/api/almacen/inventario/importar'), { cache: 'no-store', 
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al importar')
      return data as {
        ok: boolean
        creados: number
        actualizados: number
        totalProcesados: number
        filasOmitidas: number
        columnasMapeadas: Record<string, string | null>
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: INVENTARIO_KEY, refetchType: 'active' })
    },
  })
}

export function useEliminarInventarioItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(rutaInterna(`/api/almacen/inventario?id=${id}`), { cache: 'no-store',  method: 'DELETE' })
      if (!res.ok) throw new Error('Error al eliminar')
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: INVENTARIO_KEY, refetchType: 'active' })
    },
  })
}

export function useVaciarInventario() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const res = await fetch(rutaInterna('/api/almacen/inventario'), { cache: 'no-store',  method: 'DELETE' })
      if (!res.ok) throw new Error('Error al vaciar inventario')
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: INVENTARIO_KEY, refetchType: 'active' })
    },
  })
}
