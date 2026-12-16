// ===================================================================
// VIEWMODEL: Renglones oficiales de los presupuestos (F-E.2 · FD-4)
// ===================================================================
// «Los renglones oficiales rellenan PresupuestoObra/ModeloPrecons3 sin
// digitar precios» (FD-4): hooks de consulta/mutación sobre las rutas
// /api/presupuestos/:id/renglones y el buscador oficial
// /api/precons/renglones. El precio NUNCA se digita: viaja del
// renglón oficial vigente que resuelve el servidor.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { rutaInterna } from '../../rutas'
import { fdHabilitado } from '../../flags'

export interface RenglonPresupuesto {
  id: string
  codigo: string
  descripcion: string
  unidad: string | null
  cantidad: number
  precioOficial: number
  importe: number
  versionBase: number
}

export interface RenglonOficialBusqueda {
  codigo: string
  descripcion: string
  unidad: string | null
  total: number | null
  versionBase: number
}

const CLAVE_RENGLONES = (presupuestoId: string) =>
  ['presupuesto-renglones', presupuestoId] as const

export function useRenglonesPresupuesto(presupuestoId: string | null) {
  return useQuery({
    queryKey: CLAVE_RENGLONES(presupuestoId ?? ''),
    enabled: !!presupuestoId && fdHabilitado('FD-4'),
    queryFn: async () => {
      const res = await fetch(
        rutaInterna(`/api/presupuestos/${presupuestoId}/renglones`),
        { cache: 'no-store' },
      )
      if (!res.ok) throw new Error('Error al cargar los renglones del presupuesto')
      const data = (await res.json()) as { renglones: RenglonPresupuesto[]; total: number }
      return data
    },
  })
}

export function useAgregarRenglonPresupuesto(presupuestoId: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { codigo: string; cantidad: number }) => {
      const res = await fetch(
        rutaInterna(`/api/presupuestos/${presupuestoId}/renglones`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        },
      )
      const data = (await res.json().catch(() => ({}))) as {
        renglon?: RenglonPresupuesto
        error?: string
      }
      if (!res.ok) throw new Error(data.error ?? 'No se pudo añadir el renglón')
      return data.renglon
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE_RENGLONES(presupuestoId ?? '') }),
  })
}

export function useActualizarRenglonPresupuesto(presupuestoId: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { renglonId: string; cantidad: number }) => {
      const res = await fetch(
        rutaInterna(`/api/presupuestos/${presupuestoId}/renglones/${input.renglonId}`),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cantidad: input.cantidad }),
        },
      )
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error ?? 'No se pudo actualizar el renglón')
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE_RENGLONES(presupuestoId ?? '') }),
  })
}

export function useEliminarRenglonPresupuesto(presupuestoId: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (renglonId: string) => {
      const res = await fetch(
        rutaInterna(`/api/presupuestos/${presupuestoId}/renglones/${renglonId}`),
        { method: 'DELETE' },
      )
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error ?? 'No se pudo eliminar el renglón')
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE_RENGLONES(presupuestoId ?? '') }),
  })
}

/**
 * Buscador de renglones oficiales (FD-4): con retardo de 350 ms y solo
 * si FD-4 está habilitado en el despliegue. Devuelve también la base
 * vigente para mostrarla en la UI.
 */
export function useBuscarRenglonesOficiales(consulta: string) {
  const [busqueda, setBusqueda] = useState(consulta)
  useEffect(() => {
    const t = setTimeout(() => setBusqueda(consulta), 350)
    return () => clearTimeout(t)
  }, [consulta])

  const habilitado = fdHabilitado('FD-4') && busqueda.trim().length >= 2
  return useQuery({
    queryKey: ['precons-renglones', busqueda],
    enabled: habilitado,
    queryFn: async () => {
      const res = await fetch(
        rutaInterna(`/api/precons/renglones?q=${encodeURIComponent(busqueda)}`),
        { cache: 'no-store' },
      )
      if (!res.ok) throw new Error('Error al buscar renglones oficiales')
      return (await res.json()) as {
        disponible: boolean
        renglones: RenglonOficialBusqueda[]
        versionBaseVigente: number | null
        mensaje?: string
      }
    },
  })
}
