// ===================================================================
// PUENTE API DESKTOP — Interceptor global de window.fetch
// ===================================================================
// Redirige TODAS las peticiones fetch a rutas /api/* hacia el motor
// Rust (comando `api_request`), que implementa:
//
//   LECTURAS (GET):
//     - Online  → proxy contra el servidor de producción + caché local
//     - Offline → respuesta servida desde la caché local SQLite
//                 (header x-construchub-cache: stale) → la app sigue
//                 siendo 100% funcional sin conexión.
//
//   ESCRITURAS (POST/PATCH/PUT/DELETE):
//     - Online  → proxy directo al servidor (la lógica de negocio
//                 recalcula totales/inventario en el servidor, que
//                 sigue siendo la fuente de verdad).
//     - Offline → la llamada RECHAZA (TypeError, igual que un fetch
//                 de red caído) para que la capa OFF-01 del frontend
//                 encole la operación en el outbox SQLite persistente.
//
// El interceptor se instala ANTES de montar React (véase main.tsx),
// de modo que el parche de sesión 401 (interceptor-sesion.tsx) se
// compone encima y ambos conviven sin conflicto.
// ===================================================================

import { invoke } from '@tauri-apps/api/core'

/** Resultado del proxy del motor Rust. */
interface ApiProxyResult {
  status: number
  body: string | null
  contentType: string | null
  /** true si la respuesta se sirvió desde caché local (sin red). */
  stale: boolean
  /** true si la operación se encoló en el outbox (mutación offline). */
  enqueued: boolean
}

/** ¿Estamos corriendo dentro del webview de Tauri? */
export function esDesktop(): boolean {
  return typeof window !== 'undefined' && '__TAUI_INTERNALS__' in window
}

let instalado = false

/** Instala el interceptor (idempotente). Debe ejecutarse lo antes posible. */
export function installDesktopBridge(): void {
  if (instalado || typeof window === 'undefined') return
  instalado = true

  const fetchOriginal = window.fetch.bind(window)

  window.fetch = async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    let url: string
    let method: string
    let body: string | undefined

    try {
      if (typeof input === 'string') {
        url = input
        method = (init?.method ?? 'GET').toUpperCase()
      } else if (input instanceof URL) {
        url = input.href
        method = (init?.method ?? 'GET').toUpperCase()
      } else {
        url = input.url
        method = (init?.method ?? input.method ?? 'GET').toUpperCase()
      }

      if (init?.body != null) {
        if (typeof init.body === 'string') body = init.body
        else body = String(init.body)
      } else if (
        typeof input !== 'string' &&
        !(input instanceof URL) &&
        input.body
      ) {
        // Request con body: clonar para leerlo sin consumir el original
        body = await input.clone().text()
      }
    } catch {
      return fetchOriginal(input as RequestInfo, init)
    }

    // Solo interceptamos rutas de la API propia (relativas al origen local).
    if (!url.startsWith('/api/')) {
      return fetchOriginal(input as RequestInfo, init)
    }

    // Ruta API → motor Rust
    try {
      const resultado = await invoke<ApiProxyResult>('api_request', {
        method,
        path: url,
        body: body ?? null,
      })

      const headers = new Headers()
      if (resultado.contentType) {
        headers.set('content-type', resultado.contentType)
      }
      if (resultado.stale) headers.set('x-construchub-cache', 'stale')
      if (resultado.enqueued) headers.set('x-construchub-outbox', 'enqueued')

      return new Response(resultado.body ?? '', {
        status: resultado.status,
        headers,
      })
    } catch (err) {
      // El motor Rust rechazó la petición (red caída, sin caché, etc.).
      // Nos comportamos EXACTAMENTE como un fetch de red caído para que
      // la capa OFF-01 del frontend (ejecutar-o-encolar) haga su trabajo.
      console.warn('[desktop-bridge] api_request falló:', err)
      throw new TypeError('Failed to fetch')
    }
  }
}
