// ===================================================================
// VIEWMODEL: Notificaciones
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { rutaInterna } from '../../rutas'

export type TipoNotificacion =
  | 'SOBREGIRO'
  | 'PENDIENTE_PAGO'
  | 'SIN_ACTIVIDAD'
  | 'INVENTARIO_BAJO'
  | 'CRONOGRAMA_ATRASO'
  | 'EXCESO_OBRA' // F-E.3 · FD-9: excesos del módulo del inversionista
  | 'SISTEMA'
  | 'INFO'

export interface NotificacionItem {
  id: string
  tipo: TipoNotificacion
  titulo: string
  mensaje: string
  leida: boolean
  link: string | null
  refId: string | null
  createdAt: string
}

const KEY = ['notificaciones'] as const

export function useNotificaciones() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const res = await fetch(rutaInterna('/api/notificaciones'), { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar notificaciones')
      const data = await res.json()
      return {
        notificaciones: data.notificaciones as NotificacionItem[],
        noLeidas: data.noLeidas as number,
      }
    },
    refetchInterval: 60 * 1000, // Refrescar cada 1 min
    staleTime: 30 * 1000, // 30s de caché
  })
}

export function useMarcarLeida() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await fetch(rutaInterna(`/api/notificaciones/${id}/leer`), { method: 'POST' })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY, refetchType: 'active' })
    },
  })
}

export function useMarcarTodasLeidas() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      await fetch(rutaInterna('/api/notificaciones/leer-todas'), { method: 'POST' })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY, refetchType: 'active' })
    },
  })
}
