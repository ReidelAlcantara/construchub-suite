// ===================================================================
// HELPER: Ejecutar o encolar mutación
// ===================================================================
// Función compartida usada por todos los viewmodels para decidir si
// hacer fetch (online) o encolar en IndexedDB (offline).
//
// Centraliza la lógica para evitar duplicación en cada hook.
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
 * Si estamos online, hace fetch normal y devuelve la data.
 * Si estamos offline, encola en IndexedDB y devuelve { encolada: true }.
 */
export async function ejecutarOEncolar(
  params: EjecutarOEncolarParams,
): Promise<EjecutarOEncolarResult> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true

  if (!isOnline) {
    // === Modo offline: encolar ===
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
    toast.info('Operación encolada', {
      description: `${params.descripcion} — se guardará cuando recuperes conexión.`,
    })
    return { encolada: true }
  }

  // === Modo online: fetch normal ===
  // cache: 'no-store' evita que el navegador sirva respuestas cacheadas
  const res = await fetch(params.url, {
    method: params.method,
    headers: params.method === 'DELETE' ? undefined : { 'Content-Type': 'application/json' },
    body: params.method === 'DELETE' ? undefined : JSON.stringify(params.body),
    cache: 'no-store',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? `Error HTTP ${res.status}`)
  }
  return { encolada: false, data }
}
