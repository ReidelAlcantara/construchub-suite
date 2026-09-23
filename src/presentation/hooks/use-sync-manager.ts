// ===================================================================
// SYNC MANAGER — Procesa la cola offline cuando se recupera conexión
// ===================================================================
// Escucha el evento `online` del navegador y el cambio de estado del
// ConexionContext. Cuando hay conexión, procesa todas las operaciones
// encoladas en orden (FIFO).
//
// Si una operación falla, se mantiene en la cola y se notifica al usuario.
// Si tiene éxito, se elimina de la cola y se invalidan las queries
// correspondientes.
// ===================================================================

'use client'

import { useEffect, useState, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  listarOperacionesPendientes,
  eliminarOperacion,
  contarOperacionesPendientes,
  type OperacionOffline,
} from '@/lib/offline-store'
import { toast } from 'sonner'

// === Hook para contar operaciones pendientes reactivamente ===

let contadorGlobal = 0
const suscriptores = new Set<(n: number) => void>()

function notifyContador() {
  for (const cb of suscriptores) cb(contadorGlobal)
}

export async function refreshContador() {
  try {
    contadorGlobal = await contarOperacionesPendientes()
    notifyContador()
  } catch (e) {
    console.error('[offline] Error al contar operaciones:', e)
  }
}

/**
 * Hook que devuelve el número de operaciones pendientes de sincronizar.
 * Se actualiza reactivo cuando se encola o desencola.
 */
export function useOperacionesPendientes(): number {
  const [count, setCount] = useState(contadorGlobal)

  useEffect(() => {
    suscriptores.add(setCount)
    // Cargar inicial
    void refreshContador()
    return () => {
      suscriptores.delete(setCount)
    }
  }, [])

  return count
}

/**
 * Hook que procesa la cola offline cuando hay conexión.
 * Se debe usar una sola vez en un componente de alto nivel (layout).
 */
export function useSyncManager(online: boolean): {
  procesando: boolean
  forzarSincronizacion: () => void
} {
  const qc = useQueryClient()
  const [procesando, setProcesando] = useState(false)
  const [forcer, setForcer] = useState(0)

  // BUG-04: al cambiar de ejercicio se purga TODA la caché de queries.
  // Ninguna queryKey incluía el ejercicio: los datos del año anterior
  // sobrevivían hasta 5 min (staleTime de informes) o mientras el panel
  // siguiera montado. El evento lo emite auth.viewmodel.seleccionarEjercicio.
  useEffect(() => {
    const alCambiarEjercicio = () => {
      qc.clear()
    }
    window.addEventListener('construchub:ejercicio-cambiado', alCambiarEjercicio)
    return () => {
      window.removeEventListener('construchub:ejercicio-cambiado', alCambiarEjercicio)
    }
  }, [qc])

  const procesarCola = useCallback(async () => {
    if (procesando) return
    setProcesando(true)
    try {
      const ops = await listarOperacionesPendientes()
      if (ops.length === 0) {
        setProcesando(false)
        return
      }

      toast.info(`Sincronizando ${ops.length} operación(es) pendiente(s)...`)

      let exitosas = 0
      let fallidas = 0

      for (const op of ops) {
        try {
          const res = await fetch(op.url, {
            method: op.method,
            headers: op.body ? { 'Content-Type': 'application/json' } : undefined,
            body: op.body,
          })
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`)
          }
          await eliminarOperacion(op.id)
          exitosas++
        } catch (err) {
          console.error(
            `[offline] Falló operación ${op.id} (${op.descripcion}):`,
            err,
          )
          fallidas++
        }
      }

      // Invalidar todas las queries para refrescar
      qc.invalidateQueries()

      await refreshContador()

      if (exitosas > 0 && fallidas === 0) {
        toast.success(
          `${exitosas} operación(es) sincronizada(s) correctamente`,
        )
      } else if (exitosas > 0 && fallidas > 0) {
        toast.warning(
          `${exitosas} sincronizadas, ${fallidas} fallaron (se mantienen en cola)`,
          {
            description: 'Se reintentarán en la próxima sincronización.',
          },
        )
      } else if (fallidas > 0 && exitosas === 0) {
        toast.error(`No se pudo sincronizar ninguna operación (${fallidas} fallidas)`)
      }
    } catch (err) {
      console.error('[offline] Error al procesar cola:', err)
    } finally {
      setProcesando(false)
    }
  }, [procesando, qc])

  useEffect(() => {
    if (online) {
      void procesarCola()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, forcer])

  // Escuchar también el evento 'online' del navegador como respaldo.
  // A veces el contexto tarda en actualizarse, pero navigator.onLine
  // se actualiza inmediatamente al recuperar conexión.
  useEffect(() => {
    const handleOnline = () => {
      // Pequeño delay para asegurar que el contexto se haya actualizado
      setTimeout(() => void procesarCola(), 500)
    }
    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [procesarCola])

  const forzarSincronizacion = useCallback(() => {
    setForcer((f) => f + 1)
  }, [])

  return { procesando, forzarSincronizacion }
}

/**
 * Hook para encolar una operación cuando el usuario está offline.
 * Devuelve true si se encoló, false si se debe hacer el fetch normal.
 */
export function useEncolarSiOffline() {
  return async (
    online: boolean,
    op: {
      url: string
      method: 'POST' | 'PATCH' | 'DELETE'
      body?: unknown
      descripcion: string
      modulo: string
    },
  ): Promise<boolean> => {
    if (online) return false
    // Import dinámico para evitar cargar IndexedDB si no se necesita
    const { encolarOperacion } = await import('@/lib/offline-store')
    await encolarOperacion({
      url: op.url,
      method: op.method,
      body: op.body ? JSON.stringify(op.body) : undefined,
      descripcion: op.descripcion,
      modulo: op.modulo,
    })
    await refreshContador()
    toast.info('Operación encolada', {
      description: `${op.descripcion} — se guardará cuando recuperes conexión.`,
    })
    return true
  }
}
