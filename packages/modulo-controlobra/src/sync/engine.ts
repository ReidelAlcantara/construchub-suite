/**
 * ============================================================================
 * MOTOR DE SINCRONIZACIÓN (cliente) — offline-first
 * ============================================================================
 * Estrategia:
 *   1. Toda escritura local (Dexie) encola una SyncOp con opId único.
 *   2. Cuando hay red, un push por lotes aplica en el servidor (idempotente).
 *   3. Luego pull trae cambios de otros dispositivos (merge LWW por rev).
 *   4. El estado (online/offline, pendientes) se expone a la UI vía suscripción.
 *
 * F-C.5: los CICLOS viven ahora en @suite/sync (F-C.2, modo transaccional)
 * — la generalización exacta de este motor, maduro en producción:
 *   · pushCola: lote acotado, orden FK (deletes hijos→padres, upserts
 *     padres→hijos), resultados por opId, red caída → todo a pending;
 *   · decisionLWW: la fusión por rev del pull;
 *   · crearEstadoSync: el estado observable de la UI;
 *   · iniciarAutoSync: intervalo + visibilidad + arranque.
 * Lo que queda aquí es lo específico de la app: los PUERTOS Dexie (la
 * cola en IndexedDB) y fetch (con la cabecera de servicio), los mapeos
 * snake_case→camelCase del pull y la cascada de líneas al borrar una
 * certificación. La superficie pública (SyncStatus, encolar, push,
 * pull, sincronizar, iniciarAutoSync) no cambia: las 9 vistas siguen
 * importando lo mismo.
 *
 * Seguridad (F-0.1 del plan de fusión construchub-suite): las peticiones a
 * /api/sync/* viajan con la cabecera 'x-sync-secret' (VITE_SYNC_SECRET,
 * horneada por Vite en tiempo de build; el servidor la valida contra
 * SYNC_SERVICE_SECRET). Sin coincidencia el servidor responde 401/503.
 * ============================================================================
 */
import { db, uuid } from '../db'
import type { SyncOp } from '../shared/types'
import { BASE_RUTAS } from '../rutas'
import {
  pushCola,
  contarPendientes,
  decisionLWW,
  crearEstadoSync,
  MAX_INTENTOS,
  iniciarAutoSync as autoSyncPaquete,
  type PuertoCola,
  type PuertoPush,
  type ResultadoOp,
} from '@suite/sync'

// F-D.2 (port a Next): los env VITE_* los inlinea next.config.ts desde
// las variables del proyecto en el build (mismo nombre en Vercel, mismo
// valor horneado en el cliente que con Vite — cero cambios de entorno).
// F-D.4 (módulo montable): sin VITE_API_BASE explícita, la API de sync
// vive BAJO LA BASE DE MONTAJE — '' en la app raíz (misma forma que
// siempre) y '/obra' en el shell, donde los route handlers del módulo
// autorizan por SESIÓN de plataforma (la cookie viaja sola: same-origin).
const API_BASE = process.env.VITE_API_BASE ?? BASE_RUTAS
/** Secreto de servicio para /api/sync/* (F-0.1): horneado en build. */
const SYNC_SECRET = process.env.VITE_SYNC_SECRET ?? ''

/** Máximo de intentos por op; agotados, se purgan de la cola (no cuentan como pendientes). */
export { MAX_INTENTOS }

type Listener = (s: SyncStatus) => void
export interface SyncStatus {
  online: boolean
  pending: number
  syncing: boolean
  lastPushAt: number | null
  lastPullAt: number | null
  error: string | null
}

// ─── Estado observable (@suite/sync; la UI consume la forma de la app) ───
const estado = crearEstadoSync()

/** Traduce el estado del paquete (español) a la forma histórica de la app. */
function aSyncStatus(e: ReturnType<typeof estado.obtener>): SyncStatus {
  return {
    online: e.online,
    pending: e.pendientes,
    syncing: e.sincronizando,
    lastPushAt: e.ultimoPush,
    lastPullAt: e.ultimoPull,
    error: e.error,
  }
}

export function getSyncStatus(): SyncStatus { return aSyncStatus(estado.obtener()) }
export function subscribeSync(fn: Listener): () => void {
  return estado.suscribir((e) => fn(aSyncStatus(e)))
}

/** La cola de ops en Dexie — puerto PuertoCola para pushCola. */
const colaDexie: PuertoCola<SyncOp> = {
  async trabadas() {
    // Ops quedadas en 'syncing' (app cerrada a mitad de push): sin esto
    // quedan invisibles para siempre.
    return db.syncOps.where('status').equals('syncing').toArray()
  },
  async reencolar(ops) {
    await db.syncOps.bulkPut(ops.map((o) => ({ ...o, status: 'pending' as const })))
  },
  async pendientes(limite) {
    return db.syncOps.where('status').anyOf('pending', 'failed')
      .and((o) => o.attempts < MAX_INTENTOS)
      .limit(Number.isFinite(limite) ? limite : Number.MAX_SAFE_INTEGER)
      .toArray()
  },
  async marcarSincronizando(ops) {
    await db.syncOps.bulkPut(ops.map((o) => ({ ...o, status: 'syncing' as const })))
  },
  async borrar(opIds) {
    await db.syncOps.bulkDelete(opIds)
  },
  async marcarFallidas(ops) {
    await db.syncOps.bulkPut(ops)
  },
  async purgarMuertas(maxIntentos) {
    // Ops muertas (failed con intentos agotados): nunca se reenvían ni
    // deben inflar el badge (bug: «N pendientes» eterno tras borrar obra).
    const fallidas = await db.syncOps.where('status').equals('failed').toArray()
    const muertas = fallidas.filter((o) => o.attempts >= maxIntentos)
    if (muertas.length) await db.syncOps.bulkDelete(muertas.map((o) => o.opId))
    return muertas.length
  },
}

async function refreshPending() {
  await colaDexie.purgarMuertas(MAX_INTENTOS)
  estado.actualizar({ pendientes: await contarPendientes(colaDexie, MAX_INTENTOS) })
}

/** Encola una operación tras escribir localmente */
export async function encolar(
  entity: SyncOp['entity'],
  entityId: string,
  action: 'upsert' | 'delete',
  data: unknown,
): Promise<void> {
  await db.syncOps.put({
    opId: uuid(),
    entity,
    entityId,
    action,
    data,
    queuedAt: Date.now(),
    status: 'pending',
    attempts: 0,
  })
  await refreshPending()
}

async function ensureDevice(): Promise<{ deviceId: string; deviceName: string }> {
  let st = await db.syncState.get('global')
  if (!st) {
    st = {
      id: 'global', lastPullAt: null, lastPushAt: null,
      deviceId: uuid(),
      deviceName: typeof navigator !== 'undefined'
        ? `${navigator.platform || 'PC'} · ${new Date().toLocaleDateString('es-CU')}`
        : 'Dispositivo',
    }
    await db.syncState.put(st)
  }
  return { deviceId: st.deviceId, deviceName: st.deviceName }
}

/** Transporte del push — fetch con la cabecera de servicio (F-0.1). */
const pushFetch: PuertoPush<SyncOp> = {
  async enviar(ops) {
    const { deviceId } = await ensureDevice()
    const res = await fetch(`${API_BASE}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-sync-secret': SYNC_SECRET },
      body: JSON.stringify({
        ops: ops.map((o) => ({ opId: o.opId, entity: o.entity, entityId: o.entityId, action: o.action, data: o.data, deviceId })),
      }),
    })
    if (!res.ok) throw new Error(`push HTTP ${res.status}`)
    // El contrato alambre del servidor es el ResultadoOp del paquete, tal cual.
    const json = await res.json() as { results: ResultadoOp[] }
    return { resultados: json.results }
  },
}

/** PUSH: envía la cola pendiente al servidor */
export async function push(): Promise<{ applied: number; failed: number }> {
  // El estado solo se toca si hay algo que enviar: con la cola vacía el
  // badge de sincronizando no parpadea cada 60 s (paridad histórica).
  if ((await contarPendientes(colaDexie, MAX_INTENTOS)) === 0) return { applied: 0, failed: 0 }

  estado.actualizar({ sincronizando: true, error: null })
  try {
    const balance = await pushCola(colaDexie, pushFetch)
    if (!balance.error) {
      const ahora = Date.now()
      estado.actualizar({ ultimoPush: ahora })
      const st = await db.syncState.get('global')
      if (st) { st.lastPushAt = ahora; await db.syncState.put(st) }
    } else {
      estado.actualizar({ error: balance.error })
    }
    return { applied: balance.aplicadas, failed: balance.fallidas }
  } finally {
    estado.actualizar({ sincronizando: false })
    await refreshPending()
  }
}

/** PULL: trae cambios del servidor (otros dispositivos) y fusiona LWW */
export async function pull(): Promise<number> {
  estado.actualizar({ sincronizando: true, error: null })
  try {
    const st = await db.syncState.get('global')
    const since = st?.lastPullAt ? new Date(st.lastPullAt).toISOString() : '1970-01-01T00:00:00Z'
    const res = await fetch(`${API_BASE}/api/sync/pull?since=${encodeURIComponent(since)}`, { headers: { 'x-sync-secret': SYNC_SECRET } })
    if (!res.ok) throw new Error(`pull HTTP ${res.status}`)
    const json = await res.json() as {
      serverTime: string
      changes: {
        obras: any[]; partidas: any[]; suplementos: any[]; certificaciones: any[]; lineas: any[]
        conceptosNormativa?: any[]; configItems?: any[]
      }
    }
    let merged = 0

    // snake_case → camelCase mapper
    const mapRow = (row: any, map: Record<string, string>): any => {
      const out: any = {}
      for (const [camel, snake] of Object.entries(map)) {
        if (row[snake] !== undefined) out[camel] = row[snake]
      }
      return out
    }
    const obraMap = { id: 'id', nombre: 'nombre', codigoObra: 'codigo_obra', constructor: 'constructor', numeroContrato: 'numero_contrato', objetoObra: 'objeto_obra', ubicacion: 'ubicacion', inversionista: 'inversionista', fechaContrato: 'fecha_contrato', montoContratoCUP: 'monto_contrato_cup', montoSuplementosCUP: 'monto_suplementos_cup', createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted' }
    const partidaMap = { id: 'id', obraId: 'obra_id', codigo: 'codigo', codigoSuministro: 'codigo_suministro', descripcion: 'descripcion', um: 'um', cantidad: 'cantidad', precioUnitario: 'precio_unitario', importe: 'importe', etapa: 'etapa', brigada: 'brigada', listado: 'listado', origen: 'origen', createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted' }
    const suplMap = { id: 'id', obraId: 'obra_id', numero: 'numero', descripcion: 'descripcion', fecha: 'fecha', montoCUP: 'monto_cup', montoRenglonesCUP: 'monto_renglones_cup', nListados: 'n_listados', createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted' }
    const certMap = { id: 'id', obraId: 'obra_id', numero: 'numero', periodo: 'periodo', fecha: 'fecha', fechaRegistro: 'fecha_registro', montoCUP: 'monto_cup', montoRenglonesCUP: 'monto_renglones_cup', analisis: 'analisis', createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted' }
    const lineaMap = { id: 'id', certificacionId: 'certificacion_id', obraId: 'obra_id', partidaId: 'partida_id', codigo: 'codigo', codigoSuministro: 'codigo_suministro', descripcion: 'descripcion', um: 'um', cantidad: 'cantidad', precioUnitario: 'precio_unitario', importe: 'importe', etapa: 'etapa', createdAt: 'created_at' }
    const normativaMap = { id: 'id', obraId: 'obra_id', origenDocumento: 'origen_documento', numero: 'numero', descripcion: 'descripcion', importeCUP: 'importe_cup', createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted' }
    const configItemMap = { id: 'id', tipo: 'tipo', valor: 'valor', descripcion: 'descripcion', createdAt: 'created_at', updatedAt: 'updated_at', rev: 'rev', deleted: 'deleted' }

    // La DECISIÓN LWW (borrar/poner/ignorar por rev) es del paquete; la
    // aplicación (tablas Dexie + cascada de líneas) es de la app.
    const mergeLWW = async (table: any, rows: any[], map: Record<string, string>, keyName = 'id') => {
      for (const raw of rows) {
        const incoming = mapRow(raw, map)
        const local = await table.get(incoming[keyName])
        const accion = decisionLWW(local, incoming)
        if (accion === 'borrar') {
          await table.delete(incoming[keyName])
          // si es una certificación eliminada, sus líneas sobran también
          // (el servidor las borra en cascada; local las limpiamos aquí)
          if (table === db.certificaciones) {
            const lineas = await db.lineasCert.where('certificacionId').equals(incoming[keyName]).toArray()
            await db.lineasCert.bulkDelete(lineas.map((l) => l.id))
          }
          merged++
        } else if (accion === 'poner') {
          await table.put(incoming); merged++
        }
      }
    }

    await db.transaction('rw', [db.obras, db.partidas, db.suplementos, db.certificaciones, db.lineasCert, db.conceptosNormativa, db.configItems], async () => {
      await mergeLWW(db.obras, json.changes.obras, obraMap)
      await mergeLWW(db.partidas, json.changes.partidas, partidaMap)
      await mergeLWW(db.suplementos, json.changes.suplementos, suplMap)
      await mergeLWW(db.certificaciones, json.changes.certificaciones, certMap)
      // líneas: sin rev, siempre sobreescribir
      for (const raw of json.changes.lineas) {
        await db.lineasCert.put(mapRow(raw, lineaMap)); merged++
      }
      if (json.changes.conceptosNormativa?.length) {
        await mergeLWW(db.conceptosNormativa, json.changes.conceptosNormativa, normativaMap)
      }
      if (json.changes.configItems?.length) {
        await mergeLWW(db.configItems, json.changes.configItems, configItemMap)
      }
    })

    const st2 = await db.syncState.get('global')
    if (st2) { st2.lastPullAt = Date.now(); await db.syncState.put(st2) }
    estado.actualizar({ ultimoPull: st2?.lastPullAt ?? null })
    return merged
  } catch (e: any) {
    estado.actualizar({ error: String(e?.message || e) })
    return 0
  } finally {
    estado.actualizar({ sincronizando: false })
  }
}

/** Sincronización completa: push → pull */
export async function sincronizar(): Promise<void> {
  const s = estado.obtener()
  if (!s.online || s.sincronizando) return
  await push()
  await pull()
}

/** Arranque: listeners de red + auto-sync cada 60s y al volver la conexión */
let pararAuto: (() => void) | null = null

export function iniciarAutoSync(): void {
  if (pararAuto) return
  // El ESTADO online/offline lo mantiene la app (la UI lo muestra en la
  // TopBar); los DISPARADORES (intervalo, visibilidad, conexión, primer
  // ciclo) corren por el paquete.
  const alConectar = () => { estado.actualizar({ online: true }) }
  const alDesconectar = () => { estado.actualizar({ online: false }) }
  window.addEventListener('online', alConectar)
  window.addEventListener('offline', alDesconectar)
  const pararPaquete = autoSyncPaquete({ sincronizar, intervaloMs: 60_000 })
  pararAuto = () => {
    window.removeEventListener('online', alConectar)
    window.removeEventListener('offline', alDesconectar)
    pararPaquete()
    pararAuto = null
  }
  void refreshPending()
}
