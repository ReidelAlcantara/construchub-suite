import { rutaInterna } from '../rutas'

// ===================================================================
// CLIENTE HTTP TIPADO PARA VIEWMODELS
// ===================================================================
// Reemplaza el patrón repetitivo:
//   const res = await fetch(rutaInterna('/api/...'), { cache: 'no-store' })
//   if (!res.ok) { const data = await res.json().catch(() => ({})); throw new Error(data.error ?? '...') }
//   const data = await res.json()
//   return data.X as SomeType
//
// por una sola línea:
//   return apiFetch<SomeType>(rutaInterna('/api/...'))
//
// - Lanza Error con el mensaje del servidor si la respuesta no es OK.
// - Usa cache: 'no-store' por defecto (overrideable).
// - Devuelve el JSON tipado.
// ===================================================================

export interface ApiFetchOptions extends RequestInit {
  /** Si true, devuelve toda la respuesta (no solo data). Default: false. */
  rawResponse?: boolean
}

/**
 * Realiza una petición fetch tipada.
 *
 * @example
 * // GET simple
 * const obras = await apiFetch<Obra[]>(rutaInterna('/api/obras'))
 *
 * // POST
 * const obra = await apiFetch<Obra>(rutaInterna('/api/obras'), {
 *   method: 'POST',
 *   headers: { 'Content-Type': 'application/json' },
 *   body: JSON.stringify(input),
 * })
 *
 * // Con campo anidado (data.obras)
 * const data = await apiFetch<{ obras: Obra[] }>(rutaInterna('/api/obras'))
 * const obras = data.obras
 */
export async function apiFetch<T>(
  url: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const { rawResponse, ...fetchOptions } = options

  // Asegurar cache: 'no-store' por defecto salvo que se indique lo contrario
  if (!fetchOptions.cache) {
    fetchOptions.cache = 'no-store'
  }

  const res = await fetch(url, fetchOptions)
  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    const mensaje =
      (data && typeof data === 'object' && 'error' in data
        ? String((data as { error: unknown }).error)
        : null) ?? `Error ${res.status}: ${res.statusText}`
    throw new Error(mensaje)
  }

  if (rawResponse) {
    return data as T
  }

  return data as T
}

// ===================================================================
// TIPOS COMPARTIDOS DE API
// ===================================================================

export interface ApiSuccess<T> {
  ok: true
  data: T
}

export interface ApiError {
  error: string
  code?: string
  details?: unknown
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError
