// ===================================================================
// INTERCEPTOR GLOBAL DE SESIÓN EXPIRADA (401)
// ===================================================================
// Parchea window.fetch una sola vez. Cuando cualquier llamada a /api
// responde 401 (sesión expirada o inválida):
//   1. Purga la cola offline (esas operaciones ya no son reintentables:
//      se rechazarían con 401 una y otra vez).
//   2. Cierra la sesión en el cliente → la app vuelve al login.
//   3. Muestra un aviso claro al usuario.
//
// Excluye los endpoints donde un 401 es una respuesta de negocio
// esperada (login con PIN incorrecto, ping de versión, cron, etc.)
// para no provocar bucles ni falsos positivos.
//
// El procesado está deduplicado: múltiples 401 concurrentes (queries
// de React Query con retry) disparan un único cierre de sesión.
// ===================================================================

'use client'

import { useEffect } from 'react'
import { rutaInterna } from '../../rutas'

/** Instalación única del parche de fetch. */
let instalado = false
/** Deduplicación del procesado de sesión expirada. */
let procesando = false

/** Endpoints donde un 401 NO significa "sesión expirada". */
const ENDPOINTS_EXCLUIDOS = [
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/session',
  '/api/auth/usuarios',
  '/api/version',
  '/api/cron',
  '/api/health',
]

function esEndpointExcluido(url: string): boolean {
  try {
    const pathname = new URL(url, window.location.origin).pathname
    return ENDPOINTS_EXCLUIDOS.some((e) => pathname.startsWith(rutaInterna(e)))
  } catch {
    return false
  }
}

/**
 * Reacción única ante la primera respuesta 401 detectada:
 * purgar cola offline, cerrar sesión y avisar.
 */
async function procesarSesionExpirada(): Promise<void> {
  if (procesando) return
  const { useAuthViewModel } = await import('../viewmodels/auth.viewmodel')

  // Si ya no hay sesión en el cliente (p. ej. 401 concurrentes), no repetir.
  if (!useAuthViewModel.getState().sesion) return

  procesando = true
  try {
    // 1. Purgar la cola offline: sin sesión válida esas operaciones ya
    //    no se pueden sincronizar (serían 401 permanentes).
    const { limpiarCola } = await import('../../lib/offline-store')
    await limpiarCola()
    const { refreshContador } = await import('../hooks/use-sync-manager')
    await refreshContador()

    // 2. Cerrar sesión en el cliente (el estado null devuelve al login).
    await useAuthViewModel.getState().cerrarSesion()

    // 3. Aviso al usuario.
    const { toast } = await import('sonner')
    toast.error('Tu sesión ha expirado', {
      description:
        'Vuelve a iniciar sesión. Las operaciones pendientes sin sincronizar fueron descartadas.',
      duration: 8000,
    })
  } catch (error) {
    console.error('[sesion] Error al procesar sesión expirada:', error)
  } finally {
    procesando = false
  }
}

/**
 * Instala el parche de fetch una única vez por página.
 */
export function instalarInterceptor401(): void {
  if (instalado || typeof window === 'undefined') return
  instalado = true

  const fetchOriginal = window.fetch.bind(window)

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const respuesta = await fetchOriginal(input, init)
    try {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url

      if (
        respuesta.status === 401 &&
        url.includes('/api/') &&
        !esEndpointExcluido(url)
      ) {
        void procesarSesionExpirada()
      }
    } catch {
      // El interceptor nunca debe interrumpir la respuesta original.
    }
    return respuesta
  }
}

/**
 * Componente sin UI que activa el interceptor a nivel de app.
 * Montarlo una sola vez en el layout raíz.
 */
export function InterceptorSesion401() {
  useEffect(() => {
    instalarInterceptor401()
  }, [])
  return null
}
