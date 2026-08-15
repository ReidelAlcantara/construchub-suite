// ===================================================================
// VIEWMODEL: PRECONS 3
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export type TipoModeloPrecons3 = 'CONTRATO_INICIAL' | 'SUPLEMENTO_1' | 'SUPLEMENTO_2' | 'SUPLEMENTO_3' | 'SUPLEMENTO_4'

export interface ModeloPrecons3Item {
  id: string
  tipo: TipoModeloPrecons3
  objetoObraId: string
  filas: Record<string, number | null>
  observaciones: string | null
  createdAt: string
  updatedAt: string
}

const KEY = ['precons3'] as const

export function useModelosPrecons3(objetoObraId?: string) {
  return useQuery({
    queryKey: [...KEY, objetoObraId ?? ''],
    queryFn: async () => {
      const url = objetoObraId ? `/api/precons3?objetoObraId=${objetoObraId}` : '/api/precons3'
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar modelos')
      const data = await res.json()
      return data.modelos as ModeloPrecons3Item[]
    },
    enabled: !!objetoObraId || objetoObraId === undefined,
    staleTime: 0,
  })
}

export function useGuardarModeloPrecons3() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      objetoObraId: string
      tipo: TipoModeloPrecons3
      filas: Record<string, number | null>
      observaciones?: string
    }) => {
      const res = await fetch('/api/precons3', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al guardar')
      return data.modelo
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY, refetchType: 'active' })
    },
  })
}

export function useImportarPrecons3() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      archivo: File
      objetoObraId: string
      tipo: TipoModeloPrecons3
    }) => {
      const formData = new FormData()
      formData.append('archivo', input.archivo)
      formData.append('objetoObraId', input.objetoObraId)
      formData.append('tipo', input.tipo)

      const res = await fetch('/api/precons3/importar', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al importar')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY, refetchType: 'active' })
    },
  })
}

export function useEliminarModeloPrecons3() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/precons3/${id}`, { method: 'DELETE' })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY, refetchType: 'active' })
    },
  })
}

// Definición de las 19 filas PRECONS 3
export const FILAS_PRECONS3 = [
  { num: 1, label: 'Materias primas y materiales', tipo: 'directo' },
  { num: 2, label: 'Mano de obra', tipo: 'directo' },
  { num: 3, label: 'Uso de equipos', tipo: 'directo' },
  { num: 4, label: 'Otros gastos directos', tipo: 'directo' },
  { num: 5, label: 'Subtotal de costos directos', tipo: 'subtotal' },
  { num: 6, label: 'Gastos indirectos', tipo: 'indirecto' },
  { num: 7, label: 'Subtotal', tipo: 'subtotal' },
  { num: 8, label: 'Utilidad', tipo: 'margen' },
  { num: 9, label: 'Subtotal', tipo: 'subtotal' },
  { num: 10, label: 'Impuesto sobre las ventas', tipo: 'impuesto' },
  { num: 11, label: 'Impuesto sobre el trabajo', tipo: 'impuesto' },
  { num: 12, label: 'Contribución a la seguridad social', tipo: 'impuesto' },
  { num: 13, label: 'Total de impuestos', tipo: 'subtotal' },
  { num: 14, label: 'Otros componentes del precio', tipo: 'varios' },
  { num: 15, label: 'Componente 15', tipo: 'varios' },
  { num: 16, label: 'Componente 16', tipo: 'varios' },
  { num: 17, label: 'Componente 17', tipo: 'varios' },
  { num: 18, label: 'Componente 18', tipo: 'varios' },
  { num: 19, label: 'Precio total del servicio', tipo: 'total' },
] as const
