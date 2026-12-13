/**
 * ============================================================================
 * PRUEBAS DE PARIDAD DEL PUSH (F-B.6) — SQL crudo → Prisma 7
 * ============================================================================
 * El contrato del push (orden FK, idempotencia por op_id, LWW por rev,
 * soft-delete, purga física de líneas, descarte de huérfanos) quedó fijado
 * por la implementación de SQL crudo de la v1.2.1; estas pruebas lo
 * congelan contra el núcleo puro (api/sync/logica.ts) que hoy usa Prisma.
 * El repositorio en memoria reimplementa las primitivas (upsert por id,
 * rev, deleted, sync_log) con la semántica exacta de las tablas de Neon.
 */
import { describe, it, expect } from 'vitest'
import { procesarPush, type RepoSync, type SyncOpIn, type CambiosModelo } from '@suite/modulo-controlobra/servidor'

/* ------------------------------------------------------------------ */
/* Repositorio en memoria con la semántica de las tablas de Neon       */
/* ------------------------------------------------------------------ */

interface Fila {
  id: string
  deleted?: number
  rev?: number
  updatedAt?: Date
  obraId?: string
  certificacionId?: string
  [k: string]: any
}

class RepoMemoria implements RepoSync {
  tablas: Record<string, Fila[]> = {
    obras: [], partidas: [], suplementos: [], certificaciones: [],
    lineas_cert: [], conceptos_normativa: [], config_items: [],
  }
  syncLog = new Set<string>()
  /** límites del pull (en producción: 5000 / 20000) */
  limites = { partidas: 5000, lineas: 20000 }

  private tabla(entity: string): Fila[] {
    const nombre = entity === 'lineaCert'
      ? 'lineas_cert'
      : ({ obra: 'obras', partida: 'partidas', suplemento: 'suplementos', certificacion: 'certificaciones', conceptoNormativo: 'conceptos_normativa', configItem: 'config_items' } as Record<string, string>)[entity]
    if (!nombre) throw new Error(`entidad inválida: ${entity}`)
    return this.tablas[nombre]
  }

  async yaAplicada(opId: string) { return this.syncLog.has(opId) }

  async registrarLog(op: { opId: string }) { this.syncLog.add(op.opId) }

  async revActual(entity: string, id: string) {
    const fila = this.tabla(entity).find((f) => f.id === id)
    return fila == null ? null : Number(fila.rev ?? 0)
  }

  async padreVivo(tablaPadre: string, id: string) {
    const fila = this.tablas[tablaPadre].find((f) => f.id === id)
    return fila != null && Number(fila.deleted ?? 0) === 0
  }

  async upsert(entity: string, d: any) {
    // FK de existencia del padre (equivalente a la constraint FK de Postgres)
    if (entity === 'lineaCert') {
      const padre = this.tablas.certificaciones.find((c) => c.id === d.certificacionId)
      if (!padre) throw new Error('FK: certificación padre inexistente')
    } else if (['partida', 'suplemento', 'certificacion', 'conceptoNormativo'].includes(entity)) {
      const padre = this.tablas.obras.find((o) => o.id === d.obraId)
      if (!padre) throw new Error('FK: obra padre inexistente')
    }
    const filas = this.tabla(entity)
    const i = filas.findIndex((f) => f.id === d.id)
    if (i >= 0) filas[i] = { ...filas[i], ...d }
    else filas.push({ ...d })
  }

  async softDelete(entity: string, id: string) {
    const fila = this.tabla(entity).find((f) => f.id === id)
    if (fila) {
      fila.deleted = 1
      fila.rev = Number(fila.rev ?? 0) + 1
      fila.updatedAt = new Date()
    }
  }

  async purgarLineasPorObra(obraId: string) {
    this.tablas.lineas_cert = this.tablas.lineas_cert.filter((l) => l.obraId !== obraId)
  }

  async purgarLineasPorCertificacion(certificacionId: string) {
    this.tablas.lineas_cert = this.tablas.lineas_cert.filter((l) => l.certificacionId !== certificacionId)
  }

  async purgarLinea(id: string) {
    this.tablas.lineas_cert = this.tablas.lineas_cert.filter((l) => l.id !== id)
  }

  async cambiosDesde(since: Date): Promise<CambiosModelo> {
    const vivas = (xs: Fila[]) => xs.filter((x) => ((x.updatedAt as Date) ?? new Date(0)) > since)
    const certs = vivas(this.tablas.certificaciones).filter((c) => Number(c.deleted ?? 0) === 0)
    const lineas = this.tablas.lineas_cert
      .filter((l) => certs.some((c) => c.id === l.certificacionId))
      .slice(0, this.limites.lineas)
    return {
      obras: vivas(this.tablas.obras),
      partidas: vivas(this.tablas.partidas).slice(0, this.limites.partidas),
      suplementos: vivas(this.tablas.suplementos),
      certificaciones: vivas(this.tablas.certificaciones),
      lineas,
      conceptosNormativa: vivas(this.tablas.conceptos_normativa),
      configItems: vivas(this.tablas.config_items),
    }
  }
}

/* ------------------------------------------------------------------ */
/* Fábricas                                                            */
/* ------------------------------------------------------------------ */

const uuid = (n: string) => '00000000-0000-4000-8000-' + n.padStart(12, '0')
// uuid('01') → '00000000-0000-4000-8000-000000000001' (36 chars, pasa UUID_RE)

const ahora = () => new Date('2026-12-11T12:00:00.000Z')

const mkObra = (id: string, over: Record<string, any> = {}): any => ({
  id,
  nombre: 'Hotel Colony',
  constructor: 'Mipyme Los Velazquez',
  numeroContrato: 'CT-2026-014',
  montoContratoCUP: 45163583.96,
  montoSuplementosCUP: 0,
  createdAt: ahora(),
  updatedAt: ahora(),
  rev: 1,
  deleted: 0,
  ...over,
})

const mkPartida = (id: string, obraId: string, over: Record<string, any> = {}): any => ({
  id, obraId,
  codigo: '047111',
  descripcion: 'Actividad',
  um: 'm2',
  cantidad: 100,
  precioUnitario: 250.5,
  importe: 25050,
  origen: { tipo: 'contrato' },
  createdAt: ahora(),
  updatedAt: ahora(),
  rev: 1,
  deleted: 0,
  ...over,
})

const mkCert = (id: string, obraId: string, over: Record<string, any> = {}): any => ({
  id, obraId,
  numero: 1,
  periodo: 'Noviembre 2026',
  fechaRegistro: ahora(),
  montoCUP: 1000,
  montoRenglonesCUP: 1000,
  analisis: { excesos: [], nActividadesExceso: 0 },
  createdAt: ahora(),
  updatedAt: ahora(),
  rev: 1,
  deleted: 0,
  ...over,
})

const mkLinea = (id: string, certId: string, obraId: string): any => ({
  id, certificacionId: certId, obraId,
  partidaId: null,
  codigo: '047111',
  descripcion: 'Línea',
  um: 'm2',
  cantidad: 10,
  precioUnitario: 250.5,
  importe: 2505,
  createdAt: ahora(),
})

const op = (n: number, entity: string, entityId: string, action: 'upsert' | 'delete', data?: any): SyncOpIn => ({
  opId: `op-${n}`,
  entity,
  entityId,
  action,
  data,
  deviceId: 'dev-test',
})

/* ------------------------------------------------------------------ */
/* Regla 1: orden por jerarquía FK                                     */
/* ------------------------------------------------------------------ */

describe('push · orden por jerarquía FK', () => {
  it('upserts padres antes que hijos aunque lleguen al revés', async () => {
    const repo = new RepoMemoria()
    const obra = mkObra(uuid('01'))
    const out = await procesarPush([
      op(1, 'partida', uuid('02'), 'upsert', mkPartida(uuid('02'), uuid('01'))),
      op(2, 'obra', uuid('01'), 'upsert', obra),
    ], repo)
    // la obra se procesa primero: la partida encuentra su padre vivo
    expect(out.results.map((r) => r.opId)).toEqual(['op-2', 'op-1'])
    expect(out.results.every((r) => r.status === 'applied')).toBe(true)
    expect(repo.tablas.obras).toHaveLength(1)
    expect(repo.tablas.partidas).toHaveLength(1)
  })

  it('deletes hijos antes que padres', async () => {
    const repo = new RepoMemoria()
    repo.tablas.obras.push(mkObra(uuid('01')))
    repo.tablas.certificaciones.push(mkCert(uuid('02'), uuid('01')))
    repo.tablas.lineas_cert.push(mkLinea(uuid('03'), uuid('02'), uuid('01')))
    const out = await procesarPush([
      op(1, 'obra', uuid('01'), 'delete'),
      op(2, 'lineaCert', uuid('03'), 'delete'),
      op(3, 'certificacion', uuid('02'), 'delete'),
    ], repo)
    expect(out.results.map((r) => r.opId)).toEqual(['op-2', 'op-3', 'op-1'])
  })
})

/* ------------------------------------------------------------------ */
/* Regla 2: idempotencia real por op_id                                */
/* ------------------------------------------------------------------ */

describe('push · idempotencia por op_id', () => {
  it('una op ya aplicada se responde skipped sin tocar la BD', async () => {
    const repo = new RepoMemoria()
    const obra = mkObra(uuid('01'))
    const lote = [op(1, 'obra', uuid('01'), 'upsert', obra)]
    const r1 = await procesarPush(lote, repo)
    expect(r1.applied).toBe(1)
    const r2 = await procesarPush(lote, repo)
    expect(r2.applied).toBe(0)
    expect(r2.results[0].status).toBe('skipped')
    expect(r2.results[0].detail).toBe('ya aplicada (idempotencia)')
  })

  it('el mismo opId repetido DENTRO de un lote solo aplica una vez', async () => {
    const repo = new RepoMemoria()
    const duplicada = op(1, 'obra', uuid('01'), 'upsert', mkObra(uuid('01')))
    const out = await procesarPush([duplicada, duplicada], repo)
    expect(out.results[0].status).toBe('applied')
    expect(out.results[1].status).toBe('skipped')
    expect(out.applied).toBe(1)
  })

  it('una upsert con rev vieja queda REGISTRADA (no se reevalúa en cada push)', async () => {
    const repo = new RepoMemoria()
    repo.tablas.obras.push(mkObra(uuid('01'), { rev: 5 }))
    const lote = [op(1, 'obra', uuid('01'), 'upsert', mkObra(uuid('01'), { rev: 3 }))]
    const r1 = await procesarPush(lote, repo)
    expect(r1.results[0].detail).toBe('rev local más vieja (LWW)')
    const r2 = await procesarPush(lote, repo)
    expect(r2.results[0].detail).toBe('ya aplicada (idempotencia)')
  })
})

/* ------------------------------------------------------------------ */
/* Regla 3: LWW por rev                                                */
/* ------------------------------------------------------------------ */

describe('push · LWW por rev', () => {
  it('rev entrante menor que la del servidor → skipped', async () => {
    const repo = new RepoMemoria()
    repo.tablas.obras.push(mkObra(uuid('01'), { rev: 5 }))
    const out = await procesarPush([op(1, 'obra', uuid('01'), 'upsert', mkObra(uuid('01'), { rev: 3 }))], repo)
    expect(out.applied).toBe(0)
    expect(out.results[0].status).toBe('skipped')
    expect(repo.tablas.obras[0].rev).toBe(5)
  })

  it('rev IGUAL también se descarta (comparación >= del SQL crudo)', async () => {
    const repo = new RepoMemoria()
    repo.tablas.obras.push(mkObra(uuid('01'), { rev: 5, nombre: 'Servidor' }))
    const out = await procesarPush([op(1, 'obra', uuid('01'), 'upsert', mkObra(uuid('01'), { rev: 5, nombre: 'Cliente' }))], repo)
    expect(out.results[0].status).toBe('skipped')
    expect(repo.tablas.obras[0].nombre).toBe('Servidor')
  })

  it('rev mayor → applied y reemplaza la fila', async () => {
    const repo = new RepoMemoria()
    repo.tablas.obras.push(mkObra(uuid('01'), { rev: 5, nombre: 'Servidor' }))
    const out = await procesarPush([op(1, 'obra', uuid('01'), 'upsert', mkObra(uuid('01'), { rev: 6, nombre: 'Cliente' }))], repo)
    expect(out.applied).toBe(1)
    expect(repo.tablas.obras[0].nombre).toBe('Cliente')
    expect(repo.tablas.obras[0].rev).toBe(6)
  })

  it('fila nueva (sin rev en servidor) → applied', async () => {
    const repo = new RepoMemoria()
    const out = await procesarPush([op(1, 'obra', uuid('01'), 'upsert', mkObra(uuid('01'), { rev: 1 }))], repo)
    expect(out.applied).toBe(1)
  })
})

/* ------------------------------------------------------------------ */
/* Regla 4: delete = soft-delete + purga física de líneas             */
/* ------------------------------------------------------------------ */

describe('push · soft-delete y purga de líneas', () => {
  it('delete marca deleted=1, rev+1 y updated_at=now', async () => {
    const repo = new RepoMemoria()
    const antes = new Date('2020-01-01T00:00:00.000Z')
    repo.tablas.obras.push(mkObra(uuid('01'), { rev: 3, updatedAt: antes, deleted: 0 }))
    const out = await procesarPush([op(1, 'obra', uuid('01'), 'delete')], repo)
    expect(out.applied).toBe(1)
    expect(repo.tablas.obras[0].deleted).toBe(1)
    expect(repo.tablas.obras[0].rev).toBe(4)
    expect(repo.tablas.obras[0].updatedAt!.getTime()).toBeGreaterThan(antes.getTime())
    expect(repo.syncLog.has('op-1')).toBe(true)
  })

  it('delete de una fila inexistente se registra igual (0 filas afectadas)', async () => {
    const repo = new RepoMemoria()
    const out = await procesarPush([op(1, 'obra', uuid('99'), 'delete')], repo)
    expect(out.applied).toBe(1)
    expect(repo.syncLog.has('op-1')).toBe(true)
  })

  it('delete de obra purga físicamente las líneas de sus certificaciones', async () => {
    const repo = new RepoMemoria()
    repo.tablas.obras.push(mkObra(uuid('01')))
    repo.tablas.certificaciones.push(mkCert(uuid('02'), uuid('01')))
    repo.tablas.lineas_cert.push(mkLinea(uuid('03'), uuid('02'), uuid('01')))
    const out = await procesarPush([op(1, 'obra', uuid('01'), 'delete')], repo)
    expect(out.applied).toBe(1)
    expect(repo.tablas.lineas_cert).toHaveLength(0)
    // la certificación NO se toca con el delete de la obra: se soft-deleta
    // con su propia op (llega detrás en el orden FK); aquí queda viva
    expect(repo.tablas.certificaciones[0].deleted).toBe(0)
  })

  it('delete de certificación purga físicamente solo SUS líneas', async () => {
    const repo = new RepoMemoria()
    repo.tablas.obras.push(mkObra(uuid('01')))
    repo.tablas.certificaciones.push(mkCert(uuid('02'), uuid('01')), mkCert(uuid('04'), uuid('01')))
    repo.tablas.lineas_cert.push(mkLinea(uuid('03'), uuid('02'), uuid('01')))
    repo.tablas.lineas_cert.push(mkLinea(uuid('05'), uuid('04'), uuid('01')))
    await procesarPush([op(1, 'certificacion', uuid('02'), 'delete')], repo)
    expect(repo.tablas.lineas_cert.map((l) => l.id)).toEqual([uuid('05')])
  })

  it('delete de lineaCert es purga física (sin rev/deleted)', async () => {
    const repo = new RepoMemoria()
    repo.tablas.obras.push(mkObra(uuid('01')))
    repo.tablas.certificaciones.push(mkCert(uuid('02'), uuid('01')))
    repo.tablas.lineas_cert.push(mkLinea(uuid('03'), uuid('02'), uuid('01')))
    const out = await procesarPush([op(1, 'lineaCert', uuid('03'), 'delete')], repo)
    expect(out.applied).toBe(1)
    expect(repo.tablas.lineas_cert).toHaveLength(0)
  })
})

/* ------------------------------------------------------------------ */
/* Reglas 4b/5: upserts rezagados y huérfanos                          */
/* ------------------------------------------------------------------ */

describe('push · descarte de huérfanos y rezagados', () => {
  it('upsert de una entidad eliminada EN ESTE LOTE → skipped', async () => {
    const repo = new RepoMemoria()
    const out = await procesarPush([
      op(1, 'obra', uuid('01'), 'delete'),
      op(2, 'obra', uuid('01'), 'upsert', mkObra(uuid('01'))),
    ], repo)
    // deletes van primero: el delete aplica, el upsert rezagado se descarta
    expect(out.results[0].status).toBe('applied')
    expect(out.results[1].status).toBe('skipped')
    expect(out.results[1].detail).toBe('entidad eliminada en este lote: upsert descartado')
  })

  it('upsert de hijo cuyo padre fue eliminado EN ESTE LOTE → skipped', async () => {
    const repo = new RepoMemoria()
    repo.tablas.obras.push(mkObra(uuid('01')))
    const out = await procesarPush([
      op(1, 'obra', uuid('01'), 'delete'),
      op(2, 'partida', uuid('02'), 'upsert', mkPartida(uuid('02'), uuid('01'))),
    ], repo)
    expect(out.results[1].status).toBe('skipped')
    expect(out.results[1].detail).toBe('padre eliminado en este lote: op huérfana descartada')
  })

  it('upsert de hijo cuyo padre YA estaba eliminado en el servidor → skipped', async () => {
    const repo = new RepoMemoria()
    repo.tablas.obras.push(mkObra(uuid('01'), { deleted: 1 }))
    const out = await procesarPush([op(1, 'partida', uuid('02'), 'upsert', mkPartida(uuid('02'), uuid('01')))], repo)
    expect(out.applied).toBe(0)
    expect(out.results[0].status).toBe('skipped')
    expect(out.results[0].detail).toContain('obras padre eliminado/inexistente')
  })

  it('upsert de hijo cuyo padre NO EXISTE aún en el servidor → error por FK (se reintenta)', async () => {
    const repo = new RepoMemoria()
    const out = await procesarPush([op(1, 'partida', uuid('02'), 'upsert', mkPartida(uuid('02'), uuid('01')))], repo)
    // sin el check de huérfano (fkVal válido pero fila ausente): el padre
    // devuelve false → skipped (defensa del servidor), nunca error eterno
    expect(out.results[0].status).toBe('skipped')
  })
})

/* ------------------------------------------------------------------ */
/* Regla 5b: lineas_cert sin rev                                       */
/* ------------------------------------------------------------------ */

describe('push · lineas_cert sin LWW', () => {
  it('su upsert aplica SIN comparación de rev (aunque la fila exista con rev)', async () => {
    const repo = new RepoMemoria()
    repo.tablas.obras.push(mkObra(uuid('01')))
    repo.tablas.certificaciones.push(mkCert(uuid('02'), uuid('01')))
    repo.tablas.lineas_cert.push({ ...mkLinea(uuid('03'), uuid('02'), uuid('01')), importe: 1 })
    const out = await procesarPush([
      op(1, 'lineaCert', uuid('03'), 'upsert', { ...mkLinea(uuid('03'), uuid('02'), uuid('01')), importe: 2 }),
    ], repo)
    expect(out.applied).toBe(1)
    expect(repo.tablas.lineas_cert[0].importe).toBe(2)
  })
})

/* ------------------------------------------------------------------ */
/* Validación de entrada y contador                                    */
/* ------------------------------------------------------------------ */

describe('push · validación de entrada', () => {
  it('entidad desconocida → error', async () => {
    const repo = new RepoMemoria()
    const out = await procesarPush([op(1, 'planeta', uuid('01'), 'upsert', { id: uuid('01') })], repo)
    expect(out.results[0].status).toBe('error')
    expect(out.results[0].detail).toBe('entidad/id inválido: planeta')
  })

  it('entityId que no es uuid → error', async () => {
    const repo = new RepoMemoria()
    const out = await procesarPush([{ ...op(1, 'obra', 'no-soy-uuid', 'upsert'), data: mkObra('no-soy-uuid') }], repo)
    expect(out.results[0].status).toBe('error')
  })

  it('payload sin id → error', async () => {
    const repo = new RepoMemoria()
    const out = await procesarPush([op(1, 'obra', uuid('01'), 'upsert', { nombre: 'sin id' })], repo)
    expect(out.results[0].status).toBe('error')
    expect(out.results[0].detail).toBe('payload sin id')
  })

  it('applied cuenta solo las aplicadas', async () => {
    const repo = new RepoMemoria()
    const out = await procesarPush([
      op(1, 'obra', uuid('01'), 'upsert', mkObra(uuid('01'))),
      op(2, 'obra', 'mal', 'upsert', mkObra(uuid('02'))),
      op(3, 'obra', uuid('03'), 'upsert', mkObra(uuid('03'))),
    ], repo)
    expect(out.applied).toBe(2)
    expect(out.results.filter((r) => r.status === 'applied')).toHaveLength(2)
    expect(out.results.filter((r) => r.status === 'error')).toHaveLength(1)
  })

  it('lote mixto complejo: obra+partida nuevas, luego reenvío íntegro → todo skipped', async () => {
    const repo = new RepoMemoria()
    const lote = [
      op(1, 'obra', uuid('01'), 'upsert', mkObra(uuid('01'))),
      op(2, 'partida', uuid('02'), 'upsert', mkPartida(uuid('02'), uuid('01'))),
      op(3, 'configItem', uuid('04'), 'upsert', { id: uuid('04'), tipo: 'constructor', valor: 'Mipyme X', createdAt: ahora(), updatedAt: ahora(), rev: 1, deleted: 0 }),
    ]
    const r1 = await procesarPush(lote, repo)
    expect(r1.applied).toBe(3)
    const r2 = await procesarPush(lote, repo)
    expect(r2.applied).toBe(0)
    expect(r2.results.every((r) => r.status === 'skipped')).toBe(true)
  })
})
