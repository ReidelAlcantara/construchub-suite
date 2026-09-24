// ===================================================================
// HELPER: useOfflineMutation
// ===================================================================
// Envuelve useMutation de TanStack Query para que automáticamente
// encole la operación en IndexedDB cuando el navegador está offline,
// sin tener que repetir la lógica en cada viewmodel.
//
// Uso:
//   const crear = useOfflineMutation({
//     url: '/api/obras',
//     method: 'POST',
//     descripcion: (input) => `Crear obra "${input.nombre}"`,
//     modulo: 'obras',
//     invalidateQueries: [OBRAS_KEY, ['dashboard']],
//   })
//
// Cuando online: hace fetch normal y devuelve data
// Cuando offline: encola en IndexedDB, devuelve { _encolada: true }
// ===================================================================

'use client'

import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'

interface OfflineMutationOptions<TInput, TData> {
  url: string | ((input: TInput) => string)
  method: 'POST' | 'PATCH' | 'DELETE'
  /** Genera la descripción legible para mostrar en cola y toast. */
  descripcion: (input: TInput) => string
  /** Grupo de módulo para categorizar en la cola. */
  modulo: string
  /** Queries a invalidar tras éxito (online o encuelo). */
  invalidateQueries?: QueryKey[]
  /** Status code esperado en éxito (default: 200, 201 para POST). */
  successStatus?: number
}

/**
 * Hook que ejecuta una mutación online o la encola si offline.
 */
export function useOfflineMutation<TInput, TData = unknown>(
  options: OfflineMutationOptions<TInput, TData>,
) {
  const qc = useQueryClient()
  const { successStatus } = options

  return useMutation({
    mutationFn: async (input: TInput): Promise<TData> => {
      // Detectar online/offline usando navigator.onLine (más rápido que contexto)
      const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
      const url = typeof options.url === 'function' ? options.url(input) : options.url
      const descripcion = options.descripcion(input)

      if (!isOnline) {
        // === Modo offline: encolar en IndexedDB ===
        const { encolarOperacion } = await import('@/lib/offline-store')
        await encolarOperacion({
          url,
          method: options.method,
          body: options.method === 'DELETE' ? undefined : JSON.stringify(input),
          descripcion,
          modulo: options.modulo,
        })
        // Refrescar contador reactivo
        const { refreshContador } = await import('@/presentation/hooks/use-sync-manager')
        await refreshContador()

        // Mostrar toast informativo
        toast.info('Operación encolada', {
          description: `${descripcion} — se guardará cuando recuperes conexión.`,
        })

        // Devolver un stub para que el mutation se resuelva como éxito
        return { _encolada: true } as unknown as TData
      }

      // === Modo online: fetch normal ===
      const res = await fetch(url, {
        method: options.method,
        headers: options.method === 'DELETE' ? undefined : { 'Content-Type': 'application/json' },
        body: options.method === 'DELETE' ? undefined : JSON.stringify(input),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error((data as { error?: string }).error ?? `Error HTTP ${res.status}`)
      }

      return data as TData
    },
    onSuccess: () => {
      // Invalidar queries para refrescar UI
      if (options.invalidateQueries) {
        for (const queryKey of options.invalidateQueries) {
          qc.invalidateQueries({ queryKey, refetchType: 'active' })
        }
      }
    },
    // Para compat: si tiene successStatus, no hace nada extra aquí
    ...(successStatus ? {} : {}),
  })
}

/**
 * Verifica si el navegador está online.
 * Útil para componentes que necesitan saber el estado sin usar contexto.
 */
export function isOnline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true
}
