// ===================================================================
// STORE INDEXEDDB PARA OPERACIONES OFFLINE
// ===================================================================
// Almacena operaciones de escritura (POST/PATCH/DELETE) que se
// ejecutan cuando el usuario está offline. Se sincronizan
// automáticamente al recuperar la conexión.
//
// Estructura:
//   - DB: construchub-offline
//   - Store: operaciones (keyPath: 'id')
//
// Cada operación tiene:
//   - id: identificador único (uuid v4 simple)
//   - url: endpoint API
//   - method: POST | PATCH | DELETE
//   - body: datos serializados (para POST/PATCH)
//   - createdAt: timestamp para ordenar
//   - descripcion: texto legible para mostrar en UI ("Creando vale...")
//   - modulo: tipo de módulo para agrupar (obras, objetos, vales, etc.)
// ===================================================================

const DB_NAME = 'construchub-offline'
const DB_VERSION = 1
const STORE_NAME = 'operaciones'

export interface OperacionOffline {
  id: string
  url: string
  method: 'POST' | 'PATCH' | 'DELETE'
  body?: string // JSON serializado
  createdAt: number
  descripcion: string
  modulo: string // 'obras' | 'objetos' | 'vales' | 'certificaciones' | etc.
  // v1.43.0 — cola VISIBLE en la UI:
  //   status   : 'pendiente' | 'error' (undefined = pendiente, filas legacy)
  //   attempts : cuántas veces se ha intentado sincronizar
  //   lastError: mensaje del servidor del último rechazo 4xx (la op
  //              queda estacionada hasta que el usuario la descarte
  //              o la reintente desde el diálogo de la cola)
  status?: 'pendiente' | 'error'
  attempts?: number
  lastError?: string
}

let dbPromise: Promise<IDBDatabase> | null = null

/**
 * v1.43.0: clasifica el fallo de una operación al sincronizar:
 *   - 'permanente'  (4xx): el servidor NO la va a aceptar jamás — se
 *     estaciona en la cola con su error para decisión del usuario.
 *   - 'transitorio' (5xx / red caída): se reintenta en el próximo ciclo.
 * (El escritorio aplica la misma regla en el motor Rust: además
 * descarta automáticamente las huérfanas 404 / «no encontrada».)
 */
export function clasificarFalloSync(status: number): 'permanente' | 'transitorio' {
  return status >= 400 && status < 500 ? 'permanente' : 'transitorio'
}

function openDB(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB no disponible'))
  }
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('createdAt', 'createdAt', { unique: false })
        store.createIndex('modulo', 'modulo', { unique: false })
      }
    }
  })

  return dbPromise
}

/**
 * Genera un ID único simple sin dependencia externa.
 */
function generarId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
}

/**
 * Encola una operación para sincronizar cuando se recupere la conexión.
 */
export async function encolarOperacion(
  op: Omit<OperacionOffline, 'id' | 'createdAt'>,
): Promise<string> {
  const db = await openDB()
  const operacion: OperacionOffline = {
    ...op,
    id: generarId(),
    createdAt: Date.now(),
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.add(operacion)
    request.onsuccess = () => resolve(operacion.id)
    request.onerror = () => reject(request.error)
  })
}

/**
 * Lista todas las operaciones encoladas, ordenadas por fecha de creación
 * (v1.43.0: incluye las marcadas con error para el diálogo de la cola).
 */
export async function listarOperacionesPendientes(): Promise<OperacionOffline[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const request = store.getAll()
    request.onsuccess = () => {
      const items = request.result as OperacionOffline[]
      items.sort((a, b) => a.createdAt - b.createdAt)
      resolve(items)
    }
    request.onerror = () => reject(request.error)
  })
}

/**
 * Elimina una operación de la cola (tras sincronizarse exitosamente o
 * cuando el usuario la descarta desde el diálogo de la cola).
 */
export async function eliminarOperacion(id: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.delete(id)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
}

/**
 * v1.43.0: actualiza el estado de una operación (error del servidor,
 * contador de intentos, reintento manual…). Modificación parcial
 * read-modify-write sobre el registro existente.
 */
export async function actualizarOperacion(
  id: string,
  cambios: Partial<Pick<OperacionOffline, 'status' | 'attempts' | 'lastError'>>,
): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const getRequest = store.get(id)
    getRequest.onsuccess = () => {
      const op = getRequest.result as OperacionOffline | undefined
      if (!op) {
        resolve() // ya se sincronizó/descartó: nada que actualizar
        return
      }
      const actualizada: OperacionOffline = { ...op, ...cambios }
      const putRequest = store.put(actualizada)
      putRequest.onsuccess = () => resolve()
      putRequest.onerror = () => reject(putRequest.error)
    }
    getRequest.onerror = () => reject(getRequest.error)
  })
}

/**
 * v1.43.0: reintenta una operación estacionada con error (la devuelve
 * a 'pendiente' y limpia el último error del servidor).
 */
export async function reintentarOperacion(id: string): Promise<void> {
  await actualizarOperacion(id, { status: 'pendiente', lastError: undefined })
}

/**
 * v1.43.0: descarta en lote todas las operaciones marcadas con error.
 * Devuelve cuántas se eliminaron.
 */
export async function descartarOperacionesFallidas(): Promise<number> {
  const ops = await listarOperacionesPendientes()
  const fallidas = ops.filter((o) => o.status === 'error')
  const db = await openDB()
  await Promise.all(
    fallidas.map(
      (op) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite')
          const request = tx.objectStore(STORE_NAME).delete(op.id)
          request.onsuccess = () => resolve()
          request.onerror = () => reject(request.error)
        }),
    ),
  )
  return fallidas.length
}

/**
 * Cuenta las operaciones pendientes (para badge en el indicador).
 */
export async function contarOperacionesPendientes(): Promise<number> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const request = store.count()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/**
 * Limpia toda la cola (para reset o depuración).
 */
export async function limpiarCola(): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const request = store.clear()
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
}
