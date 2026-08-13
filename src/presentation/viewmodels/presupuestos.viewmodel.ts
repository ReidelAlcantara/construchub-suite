// ===================================================================
// VIEWMODEL: Presupuestos y Certificaciones
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { EstadoDocumento } from '@/domain/types'

// === Presupuestos ===

const PRESUP_KEY = ['presupuestos'] as const

export interface PresupuestoItem {
  id: string
  observaciones: string | null
  obraId: string
  objetoObraId: string
  constructorId: string | null
  numeroContrato: string | null
  valorContratoInicial: number | null
  suplemento1: number | null
  suplemento2: number | null
  suplemento3: number | null
  suplemento4: number | null
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  estado: EstadoDocumento
  constructorItem?: { id: string; nombre: string } | null
  elaboradoPor?: { id: string; nombre: string } | null
  aprobadoPor?: { id: string; nombre: string } | null
  obra: { id: string; nombre: string }
  objetoObra?: { id: string; nombre: string; numeroContrato: string; constructorContratado: string } | null
  usuario: { id: string; nombre: string }
  nombreResponsable: string
  valorTotalContratado: number | null
  totalCertificado: number
  pendientePorFacturar: number | null
}

export function usePresupuestos() {
  return useQuery({
    queryKey: PRESUP_KEY,
    queryFn: async () => {
      const res = await fetch('/api/presupuestos', { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar presupuestos')
      const data = await res.json()
      return data.presupuestos as PresupuestoItem[]
    },
  })
}

export function useCrearPresupuesto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Record<string, unknown>) => {
      const res = await fetch('/api/presupuestos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.presupuesto
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: PRESUP_KEY }),
  })
}

export function useActualizarPresupuesto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string } & Record<string, unknown>) => {
      const { id, ...datos } = input
      const res = await fetch(`/api/presupuestos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.presupuesto
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: PRESUP_KEY }),
  })
}

export function useEliminarPresupuesto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/presupuestos/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: PRESUP_KEY }),
  })
}

// === Certificaciones ===

const CERT_KEY = ['certificaciones'] as const

export interface CertificacionItem {
  id: string
  fecha: string
  mes: string
  observaciones: string | null
  obraId: string
  objetoObraId: string
  presupuestoId: string | null
  constructorId: string | null
  numeroContrato: string | null
  numeroFactura: string | null
  valorCertificado: number
  descuentoMateriales: number
  factor: number | null
  pagada: boolean
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  estado: EstadoDocumento
  constructorItem?: { id: string; nombre: string } | null
  elaboradoPor?: { id: string; nombre: string } | null
  aprobadoPor?: { id: string; nombre: string } | null
  obra: { id: string; nombre: string }
  objetoObra?: { id: string; nombre: string; numeroContrato: string; constructorContratado: string } | null
  presupuesto?: { id: string } | null
  usuario: { id: string; nombre: string }
  nombreResponsable: string
  totalFactura: number
  valorCalculado: number | null
}

export function useCertificaciones() {
  return useQuery({
    queryKey: CERT_KEY,
    queryFn: async () => {
      const res = await fetch('/api/certificaciones', { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar certificaciones')
      const data = await res.json()
      return data.certificaciones as CertificacionItem[]
    },
  })
}

export function useCrearCertificacion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Record<string, unknown>) => {
      const res = await fetch('/api/certificaciones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.certificacion
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CERT_KEY })
      // Invalidar obras porque el pendientePorFacturar cambia
      qc.invalidateQueries({ queryKey: ['obras'] })
      qc.invalidateQueries({ queryKey: ['objetos'] })
    },
  })
}

export function useActualizarCertificacion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string } & Record<string, unknown>) => {
      const { id, ...datos } = input
      const res = await fetch(`/api/certificaciones/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.certificacion
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CERT_KEY })
      qc.invalidateQueries({ queryKey: ['obras'] })
      qc.invalidateQueries({ queryKey: ['objetos'] })
    },
  })
}

/**
 * Hook específico para alternar el estado `pagada` de una certificación.
 * No recarga la página: usa invalidación de TanStack Query para mantener
 * al usuario en el módulo actual.
 */
export function useTogglePagadaCertificacion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, pagada }: { id: string; pagada: boolean }) => {
      const res = await fetch(`/api/certificaciones/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pagada }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al actualizar')
      return data.certificacion
    },
    onSuccess: () => {
      // Refrescar certificaciones (lista + detalle) sin recargar la página
      qc.invalidateQueries({ queryKey: CERT_KEY, refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['objetos'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' })
    },
  })
}

export function useEliminarCertificacion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/certificaciones/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CERT_KEY })
      qc.invalidateQueries({ queryKey: ['obras'] })
      qc.invalidateQueries({ queryKey: ['objetos'] })
    },
  })
}
