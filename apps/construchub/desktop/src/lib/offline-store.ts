// ===================================================================
// STORE DE OPERACIONES OFFLINE — VERSIÓN DESKTOP (TAURI)
// ===================================================================
// MISMA interfaz pública que la versión web (IndexedDB), pero
// respaldada por la tabla `outbox` de SQLite del motor Rust.
//
// Ventajas sobre IndexedDB en el escritorio:
//   - Persistente entre reinstalaciones del webview
//   - Reintentos automáticos con contador de intentos y error registrado
//   - Auditoría de cada push/pull/conflicto
//   - Detección de conflictos optimista (x-base-updated-at) al empujar
// ===================================================================

import { invoke } from '@tauri-apps/api/core'

export interface OperacionOffline {
  id: string
  url: string
  method: 'POST' | 'PATCH' | 'DELETE'
  body?: string // JSON serializado
  createdAt: number
  descripcion: string
  modulo: string
  // v1.43.0 — cola visible: estado, intentos y error del servidor.
  status?: 'pendiente' | 'error'
  attempts?: number
  lastError?: string
}

/** Item tal como lo devuelve el motor Rust (camelCase vía serde). */
interface OutboxItemRust {
  id: string
  method: string
  path: string
  body: string | null
  createdAt: number
  descripcion: string
  modulo: string
  status: string
  attempts: number
  lastError: string | null
}

/**
 * Genera un ID único simple sin dependencia externa (mismo formato
 * que la versión web).
 */
function generarId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
}

/**
 * Encola una operación para sincronizar cuando se recupere la
 * conexión. Se persiste en el outbox SQLite del motor Rust.
 */
export async function encolarOperacion(
  op: Omit<OperacionOffline, 'id' | 'createdAt'>,
): Promise<string> {
  const id = generarId()
  await invoke('outbox_add', {
    id,
    method: op.method,
    path: op.url,
    body: op.body ?? null,
    descripcion: op.descripcion,
    modulo: op.modulo,
  })
  return id
}

/**
 * Lista todas las operaciones encoladas, ordenadas por fecha de
 * creación (v1.43.0: incluye las marcadas con error para el diálogo
 * de la cola, con su estado/intentos/último error del servidor).
 */
export async function listarOperacionesPendientes(): Promise<OperacionOffline[]> {
  const items = await invoke<OutboxItemRust[]>('outbox_list')
  return items.map((o) => ({
    id: o.id,
    url: o.path,
    method: o.method as OperacionOffline['method'],
    body: o.body ?? undefined,
    createdAt: o.createdAt,
    descripcion: o.descripcion,
    modulo: o.modulo,
    status: o.status === 'error' ? 'error' : 'pendiente',
    attempts: o.attempts,
    lastError: o.lastError ?? undefined,
  }))
}

/**
 * v1.43.0: devuelve una operación estacionada con error a 'pendiente'
 * (botón «Reintentar» del diálogo de la cola).
 */
export async function reintentarOperacion(id: string): Promise<void> {
  await invoke('outbox_retry', { id })
}

/**
 * v1.43.0: descarta todas las operaciones marcadas con error.
 * Devuelve cuántas se eliminaron.
 */
export async function descartarOperacionesFallidas(): Promise<number> {
  const ops = await listarOperacionesPendientes()
  const fallidas = ops.filter((o) => o.status === 'error')
  for (const op of fallidas) {
    await invoke('outbox_delete', { id: op.id })
  }
  return fallidas.length
}

/**
 * Elimina una operación de la cola (p. ej. descartada por el usuario
 * tras un conflicto reportado por el servidor).
 */
export async function eliminarOperacion(id: string): Promise<void> {
  await invoke('outbox_delete', { id })
}

/**
 * Cuenta las operaciones pendientes (para el badge del indicador).
 */
export async function contarOperacionesPendientes(): Promise<number> {
  return invoke<number>('outbox_count')
}

/**
 * Limpia la cola completa (usado por el interceptor de sesión 401:
 * esas operaciones ya no son reintentables).
 */
export async function limpiarCola(): Promise<void> {
  await invoke('outbox_clear')
}
