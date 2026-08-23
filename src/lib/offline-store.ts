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
}

let dbPromise: Promise<IDBDatabase> | null = null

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
 * Lista todas las operaciones encoladas, ordenadas por fecha de creación.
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
 * Elimina una operación de la cola (tras sincronizarse exitosamente).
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
