// ===================================================================
// VIEWMODEL: Presupuestos y Certificaciones
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { EstadoDocumento } from '../../domain/types'
import { ejecutarOEncolar } from '../hooks/ejecutar-o-encolar'
import { rutaInterna } from '../../rutas'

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
      const res = await fetch(rutaInterna('/api/presupuestos'), { cache: 'no-store' })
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
      const result = await ejecutarOEncolar({
        url: '/api/presupuestos',
        method: 'POST',
        body: input,
        descripcion: `Crear presupuesto`,
        modulo: 'presupuestos',
      })
      return result.encolada ? null : (result.data as { presupuesto: unknown }).presupuesto
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: PRESUP_KEY }),
  })
}

export function useActualizarPresupuesto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string } & Record<string, unknown>) => {
      const { id, ...datos } = input
      const result = await ejecutarOEncolar({
        url: `/api/presupuestos/${id}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar presupuesto ${id}`,
        modulo: 'presupuestos',
      })
      return result.encolada ? null : (result.data as { presupuesto: unknown }).presupuesto
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: PRESUP_KEY }),
  })
}

export function useEliminarPresupuesto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await ejecutarOEncolar({
        url: `/api/presupuestos/${id}`,
        method: 'DELETE',
        descripcion: `Eliminar presupuesto ${id}`,
        modulo: 'presupuestos',
      })
      return { ok: true }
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
  /** Fecha en que se marcó como pagada (ISO). null si pendiente. */
  fechaPago: string | null
  /** Mes del pago (ej: "Agosto 2026"). null si pendiente. */
  mesPago: string | null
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
  // v1.40.0: sello «Última edición» (ISO o null si aún sin sello).
  nombreUltimaEdicion: string | null
  ultimaEdicionEn: string | null
  /** Última escritura en BD (fallback visual del sello). ISO. */
  updatedAt: string
  totalFactura: number
  valorCalculado: number | null
}

export function useCertificaciones() {
  return useQuery({
    queryKey: CERT_KEY,
    queryFn: async () => {
      const res = await fetch(rutaInterna('/api/certificaciones'), { cache: 'no-store' })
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
      const result = await ejecutarOEncolar({
        url: '/api/certificaciones',
        method: 'POST',
        body: input,
        descripcion: `Crear certificación`,
        modulo: 'certificaciones',
      })
      return result.encolada ? null : (result.data as { certificacion: unknown }).certificacion
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CERT_KEY })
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
      const result = await ejecutarOEncolar({
        url: `/api/certificaciones/${id}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar certificación ${id}`,
        modulo: 'certificaciones',
      })
      return result.encolada ? null : (result.data as { certificacion: unknown }).certificacion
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
      const result = await ejecutarOEncolar({
        url: `/api/certificaciones/${id}`,
        method: 'PATCH',
        body: { pagada },
        descripcion: `Marcar certificación ${pagada ? 'pagada' : 'pendiente'}`,
        modulo: 'certificaciones',
      })
      return result.encolada ? null : (result.data as { certificacion: unknown }).certificacion
    },
    onSuccess: () => {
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
      await ejecutarOEncolar({
        url: `/api/certificaciones/${id}`,
        method: 'DELETE',
        descripcion: `Eliminar certificación ${id}`,
        modulo: 'certificaciones',
      })
      return { ok: true }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CERT_KEY })
      qc.invalidateQueries({ queryKey: ['obras'] })
      qc.invalidateQueries({ queryKey: ['objetos'] })
    },
  })
}
