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
//
// DESKTOP (Tauri): la cola vive en el outbox SQLite del motor Rust.
// `procesarCola` delega en el comando `force_sync` (push FIFO con
// detección de conflictos + pull de cambios del resto del equipo),
// y el evento `sync://status` del motor mantiene el contador y las
// queries sincronizadas en tiempo real.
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

/** ¿Estamos dentro del webview de Tauri (desktop)? */
const ES_DESKTOP =
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

/** Payload del evento sync://status emitido por el motor Rust. */
interface EstadoSyncRust {
  online: boolean
  lastSync: number | null
  pending: number
  pushed: number
  pulled: number
  exitosas: number
  fallidas: number
  /** v1.43.0: huérfanas descartadas automáticamente (404/no encontrada). */
  descartadas: number
}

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

    // DESKTOP: mantener el contador sincronizado con el motor Rust
    let desuscribir: (() => void) | undefined
    if (ES_DESKTOP) {
      void (async () => {
        const { listen } = await import('@tauri-apps/api/event')
        listen<EstadoSyncRust>('sync://status', (e) => {
          contadorGlobal = e.payload.pending
          notifyContador()
        })
          .then((d) => (desuscribir = d))
          .catch(() => {})
      })()
    }

    return () => {
      suscriptores.delete(setCount)
      desuscribir?.()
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

  const procesarCola = useCallback(async () => {
    if (procesando) return
    setProcesando(true)
    try {
      // DESKTOP: delegar en el motor Rust (push FIFO + pull del equipo)
      if (ES_DESKTOP) {
        const { invoke } = await import('@tauri-apps/api/core')
        const resumen = await invoke<{
          exitosas: number
          fallidas: number
          descartadas: number
          online: boolean
        }>('force_sync')
        await refreshContador()
        qc.invalidateQueries()
        if (resumen.exitosas > 0 && resumen.fallidas === 0) {
          toast.success(
            `${resumen.exitosas} operación(es) sincronizada(s) correctamente`,
          )
        } else if (resumen.exitosas > 0 && resumen.fallidas > 0) {
          toast.warning(
            `${resumen.exitosas} sincronizadas, ${resumen.fallidas} con error`,
            {
              description:
                'Las fallidas quedan en cola con el error del servidor. Ábrelas desde el botón «en cola» del encabezado para reintentarlas o descartarlas.',
            },
          )
        } else if (resumen.fallidas > 0) {
          toast.error(
            `No se pudo sincronizar ninguna operación (${resumen.fallidas} fallidas)`,
            {
              description:
                'Ábrelas desde el botón «en cola» del encabezado para ver el error del servidor y reintentarlas o descartarlas.',
            },
          )
        }
        // v1.43.0: huérfanas eliminadas (p. ej. su obra fue borrada) —
        // aviso independiente del resultado de las demás.
        if (resumen.descartadas > 0) {
          toast.info(
            `${resumen.descartadas} operación(es) descartada(s) automáticamente`,
            {
              description:
                'Dependían de algo que ya no existe en el servidor (p. ej. una obra eliminada).',
            },
          )
        }
        return
      }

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

  // DESKTOP: escuchar los eventos del motor de sincronización — cuando
  // el motor completa un pull (datos nuevos del resto del equipo) invalidar
  // todas las queries para que la UI refleje los cambios al instante.
  useEffect(() => {
    if (!ES_DESKTOP) return
    let desuscribir: (() => void) | undefined
    void (async () => {
      const { listen } = await import('@tauri-apps/api/event')
      listen<EstadoSyncRust>('sync://status', (e) => {
        if (e.payload.pulled > 0) {
          qc.invalidateQueries()
        }
      })
        .then((d) => (desuscribir = d))
        .catch(() => {})
    })()
    return () => {
      desuscribir?.()
    }
  }, [qc])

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
