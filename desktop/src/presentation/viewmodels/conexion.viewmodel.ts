// ===================================================================
// VIEWMODEL: Estado de conexión (online/offline)
// ===================================================================
// Hook que detecta el estado de conexión real de la aplicación.
//
// Combina dos estrategias:
//   1. navigator.onLine — detección instantánea (cambio de red)
//   2. Ping real al servidor cada 30s — verifica que hay internet
//      y no solo conexión local (WiFi sin internet, etc.)
//
// DESKTOP (Tauri): la verificación del servidor delega en el comando
// `sync_status` del motor Rust (ping real a /api/version con timeout
// propio). El resto del flujo (toasts, invalidación, espejo no
// reactivo) queda idéntico al de la web.
//
// Estados:
//   - 'online': conexión verificada con el servidor
//   - 'offline': sin conexión de red o sin respuesta del servidor
//   - 'verificando': comprobando conexión (transitorio)
//
// Notificaciones:
//   - Toast al pasar de offline → online ("Conexión restablecida")
//   - Toast al pasar de online → offline ("Sin conexión")
//   - Invaldación de queries al restablecer conexión
// ===================================================================

'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

export type EstadoConexion = 'online' | 'offline' | 'verificando'

/**
 * Espejo del estado de conexión FUERA de React. Lo actualiza useConexion
 * en cada cambio y lo leen utilidades no-reactivas (p. ej. ejecutarOEncolar)
 * para decidir el fallback de encolado ante fallos de red reales.
 */
export const estadoConexionRef: { estado: EstadoConexion } = { estado: 'verificando' }

const PING_INTERVAL = 30 * 1000 // Verificar cada 30s
const PING_TIMEOUT = 3000 // 3s de timeout
const PING_URL = '/api/version' // Endpoint ligero para ping

export function useConexion() {
  const [estado, setEstado] = useState<EstadoConexion>('verificando')
  const [ultimoPing, setUltimoPing] = useState<Date | null>(null)
  const queryClient = useQueryClient()
  const estadoAnteriorRef = useRef<EstadoConexion>('verificando')

  // Cambia el estado manteniendo sincronizado el espejo no-reactivo.
  const actualizarEstado = useCallback((nuevo: EstadoConexion) => {
    estadoConexionRef.estado = nuevo
    setEstado(nuevo)
  }, [])

  // Verificación real: en el desktop pregunta al motor Rust (ping real
  // contra /api/version del servidor de producción); en la web hace
  // ping directo con timeout.
  const verificarServidor = useCallback(async (): Promise<boolean> => {
    // DESKTOP: estado de conexión del motor de sincronización
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      try {
        const { invoke } = await import('@tauri-apps/api/core')
        const estado = await invoke<{ online: boolean }>('sync_status')
        return estado.online
      } catch {
        return false
      }
    }
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), PING_TIMEOUT)

      const res = await fetch(PING_URL, {
        cache: 'no-store',
        signal: controller.signal,
        // HEAD no descarga body, más rápido
        method: 'HEAD',
      })

      clearTimeout(timeoutId)
      return res.ok
    } catch {
      return false
    }
  }, [])

  // Verificar conexión completa (red + servidor)
  const verificarCompleta = useCallback(async () => {
    // Si navigator.onLine es false, no hay red — offline seguro
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      actualizarEstado('offline')
      setUltimoPing(new Date())
      return
    }

    // Si hay red, verificar que el servidor responde
    // (mantiene 'online' si ya lo estaba; 'verificando' en otro caso)
    actualizarEstado(estadoConexionRef.estado === 'online' ? 'online' : 'verificando')
    const serverOk = await verificarServidor()
    actualizarEstado(serverOk ? 'online' : 'offline')
    setUltimoPing(new Date())
  }, [verificarServidor, actualizarEstado])

  useEffect(() => {
    // Verificación inicial — deferida un tick: evita setState síncrono
    // dentro del cuerpo del efecto (react-hooks/set-state-in-effect).
    const tInicial = setTimeout(() => void verificarCompleta(), 0)

    // Escuchar eventos de cambio de red del navegador
    const handleOnline = () => {
      // El navegador dice que hay red, pero verificamos el servidor
      verificarCompleta()
    }
    const handleOffline = () => {
      actualizarEstado('offline')
      setUltimoPing(new Date())
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    // Verificación periódica cada 30s
    const interval = setInterval(verificarCompleta, PING_INTERVAL)

    return () => {
      clearTimeout(tInicial)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      clearInterval(interval)
    }
  }, [verificarCompleta])

  // Efecto para toasts y invalidación al cambiar estado
  useEffect(() => {
    const anterior = estadoAnteriorRef.current
    if (anterior === estado) return

    // Pasó de offline → online
    if (anterior === 'offline' && estado === 'online') {
      toast.success('Conexión restablecida', {
        description: 'Los datos se han actualizado.',
      })
      // Invalidar todas las queries para refrescar datos
      queryClient.invalidateQueries()
    }

    // Pasó de online → offline
    if (anterior === 'online' && estado === 'offline') {
      toast.error('Sin conexión', {
        description: 'La creación y edición está deshabilitada temporalmente.',
        duration: 6000,
      })
    }

    estadoAnteriorRef.current = estado
  }, [estado, queryClient])

  // Forzar verificación manual
  const forzarVerificacion = useCallback(() => {
    actualizarEstado('verificando')
    verificarCompleta()
  }, [verificarCompleta, actualizarEstado])

  return {
    estado,
    online: estado === 'online',
    offline: estado === 'offline',
    verificando: estado === 'verificando',
    ultimoPing,
    forzarVerificacion,
  }
}
