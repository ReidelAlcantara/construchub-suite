// ===================================================================
// HELPER: Ejecutar o encolar mutación
// ===================================================================
// Función compartida usada por todos los viewmodels para decidir si
// hacer fetch (online) o encolar en IndexedDB (offline).
//
// Centraliza la lógica para evitar duplicación en cada hook.
//
// OFF-01: navigator.onLine puede mentir ("WiFi sin internet" indica
// red local sin salida a internet). Si el fetch falla con un error
// de red REAL (TypeError / "Failed to fetch"), la operación se encola
// con toast persistente en lugar de perderse. La redacción del aviso
// usa el estado verificado del contexto de conexión (ping real).
// ===================================================================

import { toast } from 'sonner'

interface EjecutarOEncolarParams {
  url: string
  method: 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  descripcion: string
  modulo: string
}

interface EjecutarOEncolarResult {
  encolada: boolean
  data?: unknown
}

/**
 * Encola la operación en IndexedDB, refresca el contador del indicador
 * y notifica al usuario. `porFalloRed` marca el fallback ante un fallo
 * de red con navegador aparentemente online: toast persistente.
 */
async function encolar(
  params: EjecutarOEncolarParams,
  porFalloRed: boolean,
): Promise<EjecutarOEncolarResult> {
  const { encolarOperacion } = await import('@/lib/offline-store')
  await encolarOperacion({
    url: params.url,
    method: params.method,
    body: params.method === 'DELETE' ? undefined : JSON.stringify(params.body),
    descripcion: params.descripcion,
    modulo: params.modulo,
  })
  const { refreshContador } = await import('@/presentation/hooks/use-sync-manager')
  await refreshContador()

  if (porFalloRed) {
    // Toast persistente: el usuario debe saber que su operación NO se
    // perdió, pero tampoco que ya está guardada.
    const { estadoConexionRef } = await import('@/presentation/viewmodels/conexion.viewmodel')
    const sinConexionVerificada = estadoConexionRef.estado !== 'online'
    toast.warning('No se pudo conectar con el servidor', {
      description: sinConexionVerificada
        ? `${params.descripcion} quedó encolada. Se enviará automáticamente al restablecer la conexión.`
        : `${params.descripcion} quedó encolada por un fallo de red puntual. Se enviará al reintentar la conexión.`,
      duration: Infinity,
    })
  } else {
    toast.info('Operación encolada', {
      description: `${params.descripcion} — se guardará cuando recuperes conexión.`,
    })
  }
  return { encolada: true }
}

/**
 * Detecta un fallo de red real de fetch (la petición nunca obtuvo
 * respuesta del servidor). No confunde errores HTTP ni de negocio,
 * que siguen lanzándose al viewmodel como hasta ahora.
 */
function esFalloDeRed(error: unknown): boolean {
  if (error instanceof TypeError) return true
  const mensaje = error instanceof Error ? error.message : String(error)
  return /failed to fetch|load failed|fetch failed|network\s?error|internet disconnected/i.test(
    mensaje,
  )
}

/**
 * Si estamos online, hace fetch normal y devuelve la data.
 * Si estamos offline, encola en IndexedDB y devuelve { encolada: true }.
 * Si el fetch falla por red real (navigator.onLine mentía), también
 * encola — la operación nunca se pierde por un fallo de conexión.
 */
export async function ejecutarOEncolar(
  params: EjecutarOEncolarParams,
): Promise<EjecutarOEncolarResult> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true

  if (!isOnline) {
    // === Modo offline: encolar ===
    return encolar(params, false)
  }

  // === Modo online: fetch normal ===
  // cache: 'no-store' evita que el navegador sirva respuestas cacheadas.
  // Solo los fallos del PROPIO fetch (sin respuesta del servidor) son
  // candidatos a encolado; los errores HTTP se tratan fuera del try.
  let res: Response
  try {
    res = await fetch(params.url, {
      method: params.method,
      headers: params.method === 'DELETE' ? undefined : { 'Content-Type': 'application/json' },
      body: params.method === 'DELETE' ? undefined : JSON.stringify(params.body),
      cache: 'no-store',
    })
  } catch (error) {
    // OFF-01: si el fallo es de red real, encolar en vez de perder la
    // operación (los errores HTTP 4xx/5xx nunca llegan a este punto).
    if (esFalloDeRed(error)) {
      return encolar(params, true)
    }
    throw error
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? `Error HTTP ${res.status}`)
  }
  return { encolada: false, data }
}
