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
 * Seguridad (F-0.1 del plan de fusión construchub-suite): las peticiones a
 * /api/sync/* viajan con la cabecera 'x-sync-secret' (VITE_SYNC_SECRET,
 * horneada por Vite en tiempo de build; el servidor la valida contra
 * SYNC_SERVICE_SECRET). Sin coincidencia el servidor responde 401/503.
 * ============================================================================
 */
import { db, uuid } from '@/db'
import type { SyncOp } from '@/shared/types'
import { ordenarOps } from '@/sync/orden'

const API_BASE = import.meta.env.VITE_API_BASE ?? ''
/** Secreto de servicio para /api/sync/* (F-0.1): horneado por Vite en build. */
const SYNC_SECRET = import.meta.env.VITE_SYNC_SECRET ?? ''

type Listener = (s: SyncStatus) => void
export interface SyncStatus {
  online: boolean
  pending: number
  syncing: boolean
  lastPushAt: number | null
  lastPullAt: number | null
  error: string | null
}

const status: SyncStatus = {
  online: typeof navigator !== 'undefined' ? navigator.onLine : true,
  pending: 0,
  syncing: false,
  lastPushAt: null,
  lastPullAt: null,
  error: null,
}
const listeners = new Set<Listener>()
let timer: ReturnType<typeof setInterval> | null = null

export function getSyncStatus(): SyncStatus { return { ...status } }
export function subscribeSync(fn: Listener): () => void {
  listeners.add(fn)
  fn({ ...status })
  return () => listeners.delete(fn)
}
function emit() { for (const l of listeners) l({ ...status }) }

/** Máximo de intentos por op; agotados, se purgan de la cola (no cuentan como pendientes) */
export const MAX_INTENTOS = 5

async function refreshPending() {
  // Purgar ops muertas (status failed con intentos agotados): nunca se reenvían
  // y no deben inflar el badge de pendientes (bug: "N pendientes" eterno tras
  // borrar una obra). Se cuentan solo las reintentables.
  const fallidas = await db.syncOps.where('status').equals('failed').toArray()
  const muertas = fallidas.filter((o) => o.attempts >= MAX_INTENTOS)
  if (muertas.length) await db.syncOps.bulkDelete(muertas.map((o) => o.opId))
  status.pending = await db.syncOps.where('status').anyOf('pending', 'failed')
    .and((o) => o.attempts < MAX_INTENTOS).count()
  emit()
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

/** PUSH: envía la cola pendiente al servidor */
export async function push(): Promise<{ applied: number; failed: number }> {
  // Recuperar ops trabadas en 'syncing' (app cerrada a mitad de push):
  // sin esto quedan invisibles para siempre — ni se envían ni cuentan como pendientes.
  const trabadas = await db.syncOps.where('status').equals('syncing').toArray()
  if (trabadas.length) {
    await db.syncOps.bulkPut(trabadas.map((o) => ({ ...o, status: 'pending' as const })))
  }
  const ops = await db.syncOps.where('status').anyOf('pending', 'failed')
    .and((o) => o.attempts < MAX_INTENTOS)
    .limit(200)
    .toArray()
  if (!ops.length) return { applied: 0, failed: 0 }
  status.syncing = true; status.error = null; emit()

  // Orden por jerarquía FK: deletes hijos→padres, upserts padres→hijos.
  // Sin esto, el DELETE de una obra puede llegar antes que los upserts de sus
  // partidas y estos fallan por FK para siempre (cola interminable).
  const ordenadas = ordenarOps(ops)

  // marcar syncing
  await db.syncOps.bulkPut(ordenadas.map((o) => ({ ...o, status: 'syncing' as const })))

  try {
    const { deviceId } = await ensureDevice()
    const res = await fetch(`${API_BASE}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-sync-secret': SYNC_SECRET },
      body: JSON.stringify({
        ops: ordenadas.map((o) => ({ opId: o.opId, entity: o.entity, entityId: o.entityId, action: o.action, data: o.data, deviceId })),
      }),
    })
    if (!res.ok) throw new Error(`push HTTP ${res.status}`)
    const json = await res.json() as { results: Array<{ opId: string; status: string; detail?: string }> }

    await db.transaction('rw', db.syncOps, async () => {
      for (const r of json.results) {
        const op = ordenadas.find((o) => o.opId === r.opId)
        if (!op) continue
        if (r.status === 'applied' || r.status === 'skipped') {
          await db.syncOps.delete(op.opId)
        } else {
          await db.syncOps.put({ ...op, status: 'failed', attempts: op.attempts + 1, lastError: r.detail })
        }
      }
    })
    status.lastPushAt = Date.now()
    const st = await db.syncState.get('global')
    if (st) { st.lastPushAt = status.lastPushAt; await db.syncState.put(st) }
    return { applied: json.results.filter((r) => r.status === 'applied').length, failed: json.results.filter((r) => r.status === 'error').length }
  } catch (e: any) {
    // red caída: devolver a pending
    await db.syncOps.bulkPut(ordenadas.map((o) => ({ ...o, status: 'pending' as const })))
    status.error = String(e?.message || e)
    return { applied: 0, failed: ordenadas.length }
  } finally {
    status.syncing = false
    await refreshPending()
  }
}

/** PULL: trae cambios del servidor (otros dispositivos) y fusiona LWW */
export async function pull(): Promise<number> {
  status.syncing = true; status.error = null; emit()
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

    const mergeLWW = async (table: any, rows: any[], map: Record<string, string>, keyName = 'id') => {
      for (const raw of rows) {
        const incoming = mapRow(raw, map)
        if (incoming.deleted === 1) {
          await table.delete(incoming[keyName])
          // si es una certificación eliminada, sus líneas sobran también
          // (el servidor las borra en cascada; local las limpiamos aquí)
          if (table === db.certificaciones) {
            const lineas = await db.lineasCert.where('certificacionId').equals(incoming[keyName]).toArray()
            await db.lineasCert.bulkDelete(lineas.map((l) => l.id))
          }
          merged++
          continue
        }
        const local = await table.get(incoming[keyName])
        if (!local || Number(incoming.rev) > Number(local.rev)) { await table.put(incoming); merged++ }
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
    status.lastPullAt = st2?.lastPullAt ?? null
    return merged
  } catch (e: any) {
    status.error = String(e?.message || e)
    return 0
  } finally {
    status.syncing = false
    emit()
  }
}

/** Sincronización completa: push → pull */
export async function sincronizar(): Promise<void> {
  if (!status.online || status.syncing) return
  await push()
  await pull()
}

/** Arranque: listeners de red + auto-sync cada 60s y al volver la conexión */
export function iniciarAutoSync(): void {
  if (timer) return
  const setOnline = (v: boolean) => { status.online = v; emit(); if (v) void sincronizar() }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => setOnline(true))
    window.addEventListener('offline', () => setOnline(false))
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void sincronizar()
    })
  }
  timer = setInterval(() => { if (status.online) void sincronizar() }, 60_000)
  void refreshPending()
  void sincronizar()
}
