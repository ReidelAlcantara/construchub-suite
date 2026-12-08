/**
 * Base de datos local (IndexedDB vía Dexie) — fuente de verdad OFFLINE.
 * Toda la app lee/escribe aquí; la sincronización con Neon es asíncrona.
 */
import Dexie, { type Table } from 'dexie'
import type {
  Obra, Partida, Suplemento, Certificacion, LineaCertificacion, SyncOp, SyncState,
  ConceptoNormativo, ConfigItem,
} from '@/shared/types'

export class ControlObraDB extends Dexie {
  obras!: Table<Obra, string>
  partidas!: Table<Partida, string>
  suplementos!: Table<Suplemento, string>
  certificaciones!: Table<Certificacion, string>
  lineasCert!: Table<LineaCertificacion, string>
  conceptosNormativa!: Table<ConceptoNormativo, string>
  configItems!: Table<ConfigItem, string>
  syncOps!: Table<SyncOp, string>
  syncState!: Table<SyncState, string>

  constructor() {
    super('control-obra-cuba')
    this.version(1).stores({
      // Índices: obraId para filtrar por obra, codigo para matching, rev para sync
      obras: 'id, nombre, constructor, numeroContrato, updatedAt, rev, deleted',
      partidas: 'id, obraId, codigo, [obraId+codigo], origen, updatedAt, rev, deleted',
      suplementos: 'id, obraId, numero, updatedAt, rev, deleted',
      certificaciones: 'id, obraId, numero, fechaRegistro, updatedAt, rev, deleted',
      lineasCert: 'id, certificacionId, obraId, partidaId, [obraId+codigo], codigo',
      syncOps: 'opId, status, queuedAt, entity, entityId',
      syncState: 'id',
    })
    // v2 (2026-12-04): conceptosNormativa (hoja resumen normativa del constructor)
    this.version(2).stores({
      conceptosNormativa: 'id, obraId, numero, origenDocumento, updatedAt, rev, deleted',
    })
    // v3 (2026-12-08): configItems (catálogo de configuración global: constructores,
    // objetos de obra, ubicaciones, inversionistas → listas desplegables)
    this.version(3).stores({
      configItems: 'id, tipo, valor, updatedAt, rev, deleted',
    })
  }
}

export const db = new ControlObraDB()

/** Genera UUID v4 (crypto.randomUUID con fallback para navegadores viejos) */
export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function nowISO(): string {
  return new Date().toISOString()
}
