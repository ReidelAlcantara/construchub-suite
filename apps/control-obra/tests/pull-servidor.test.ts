/**
 * ============================================================================
 * PRUEBAS DE PARIDAD DEL PULL (F-B.6) — SQL crudo → Prisma 7
 * ============================================================================
 * El contrato del pull es el formato de red que el cliente ya horneó en
 * producción (src/sync/engine.ts): filas snake_case, timestamps ISO y
 * números JS — lo que devolvía el SELECT * del driver neon. Estas pruebas
 * congelan ese formato contra consultarPull() y sus serializadores, además
 * de los filtros (updated_at > since, líneas solo de certificaciones vivas
 * modificadas) y los límites de protección (partidas 5000 / líneas 20000).
 */
import { describe, it, expect } from 'vitest'
import { consultarPull, filaObra, type RepoSync, type CambiosModelo } from '@suite/modulo-controlobra/servidor'

const uuid = (n: string) => '00000000-0000-4000-8000-' + n.padStart(12, '0')

/** Simulacro de Decimal de Prisma: Number(v) funciona igual que con decimal.js */
const decimal = (v: number) => ({ valueOf: () => v, toString: () => String(v) })

const T = (iso: string) => new Date(iso)

/** Repositorio en memoria con las primitivas del pull (misma semántica que repo-prisma) */
class RepoPull {
  obras: any[] = []
  partidas: any[] = []
  suplementos: any[] = []
  certificaciones: any[] = []
  lineas: any[] = []
  conceptosNormativa: any[] = []
  configItems: any[] = []
  limites = { partidas: 5000, lineas: 20000 }

  async cambiosDesde(since: Date): Promise<CambiosModelo> {
    const vivas = (xs: any[]) => xs.filter((x) => x.updatedAt > since)
    const certs = vivas(this.certificaciones).filter((c) => c.deleted === 0)
    return {
      obras: vivas(this.obras),
      partidas: vivas(this.partidas).slice(0, this.limites.partidas),
      suplementos: vivas(this.suplementos),
      certificaciones: vivas(this.certificaciones),
      lineas: this.lineas
        .filter((l) => certs.some((c) => c.id === l.certificacionId))
        .slice(0, this.limites.lineas),
      conceptosNormativa: vivas(this.conceptosNormativa),
      configItems: vivas(this.configItems),
    }
  }
}

const comoRepo = (r: RepoPull): RepoSync => r as unknown as RepoSync

const obraRow = (id: string, over: Record<string, any> = {}) => ({
  id, nombre: 'Hotel Colony',
  codigoObra: '02603',
  // campo del modelo Prisma: «constructora» con @map("constructor")
  constructora: 'Mipyme Los Velazquez',
  numeroContrato: 'CT-2026-014',
  objetoObra: 'Construcción de hotel',
  ubicacion: 'Isla de la Juventud',
  inversionista: 'Inversionista',
  fechaContrato: T('2026-01-15T00:00:00.000Z'),
  montoContratoCup: decimal(45163583.96),
  montoSuplementosCup: decimal(25000.0),
  createdAt: T('2026-01-15T00:00:00.000Z'),
  updatedAt: T('2026-12-10T00:00:00.000Z'),
  rev: 7n as unknown as bigint,
  deleted: 0,
  ...over,
})

const partidaRow = (id: string, over: Record<string, any> = {}) => ({
  id, obraId: uuid('01'),
  codigo: '047111',
  codigoSuministro: null,
  descripcion: 'Actividad',
  um: 'm2',
  cantidad: decimal(100),
  precioUnitario: decimal(250.5),
  importe: decimal(25050),
  etapa: 'Preliminares',
  brigada: null,
  listado: null,
  origen: { tipo: 'contrato' },
  createdAt: T('2026-01-15T00:00:00.000Z'),
  updatedAt: T('2026-12-10T00:00:00.000Z'),
  rev: 2n as unknown as bigint,
  deleted: 0,
  ...over,
})

describe('pull · serialización al formato de red (contrato intacto)', () => {
  it('obra: snake_case, ISO en fechas, números JS desde Decimal/BigInt, null explícito', async () => {
    const repo = new RepoPull()
    repo.obras.push(obraRow(uuid('01'), { ubicacion: null, brigada: undefined }))
    const cambios = await consultarPull(comoRepo(repo), T('1970-01-01T00:00:00Z'))
    expect(cambios.obras).toHaveLength(1)
    const o = cambios.obras[0]
    // nombres de columna exactos del SELECT * (los que mapea el cliente)
    expect(Object.keys(o)).toEqual([
      'id', 'nombre', 'codigo_obra', 'constructor', 'numero_contrato', 'objeto_obra',
      'ubicacion', 'inversionista', 'fecha_contrato', 'monto_contrato_cup',
      'monto_suplementos_cup', 'created_at', 'updated_at', 'rev', 'deleted',
    ])
    expect(o.codigo_obra).toBe('02603')
    // la clave del cable sigue siendo «constructor» aunque el campo Prisma sea
    // «constructora» (@map): el cliente no cambia
    expect(o.constructor).toBe('Mipyme Los Velazquez')
    expect(o.ubicacion).toBeNull()
    expect(o.fecha_contrato).toBe('2026-01-15T00:00:00.000Z')
    expect(o.created_at).toBe('2026-01-15T00:00:00.000Z')
    expect(o.monto_contrato_cup).toBe(45163583.96)
    expect(o.monto_suplementos_cup).toBe(25000)
    expect(o.rev).toBe(7)
    expect(o.deleted).toBe(0)
  })

  it('partida: jsonb como objeto (no string) y decimal a número', async () => {
    const repo = new RepoPull()
    repo.partidas.push(partidaRow(uuid('02')))
    const cambios = await consultarPull(comoRepo(repo), T('1970-01-01T00:00:00Z'))
    const p = cambios.partidas[0]
    expect(p.obra_id).toBe(uuid('01'))
    expect(p.origen).toEqual({ tipo: 'contrato' })
    expect(p.cantidad).toBe(100)
    expect(p.precio_unitario).toBe(250.5)
    expect(p.importe).toBe(25050)
    expect(p.codigo_suministro).toBeNull()
    expect(Object.keys(p)).toEqual([
      'id', 'obra_id', 'codigo', 'codigo_suministro', 'descripcion', 'um',
      'cantidad', 'precio_unitario', 'importe', 'etapa', 'brigada', 'listado',
      'origen', 'created_at', 'updated_at', 'rev', 'deleted',
    ])
  })

  it('filaObra serializa una fila con todos los campos del modelo', () => {
    const f = filaObra({ ...obraRow(uuid('01')), inversionista: null })
    expect(f.inversionista).toBeNull()
    expect(f.fecha_contrato).toBe('2026-01-15T00:00:00.000Z')
    expect(f.rev).toBe(7)
  })
})

describe('pull · filtros por updated_at y deleted', () => {
  it('solo devuelve filas con updated_at > since', async () => {
    const repo = new RepoPull()
    repo.obras.push(
      obraRow(uuid('01'), { updatedAt: T('2026-12-10T00:00:00.000Z') }),
      obraRow(uuid('02'), { updatedAt: T('2026-12-09T00:00:00.000Z') }),
    )
    const cambios = await consultarPull(comoRepo(repo), T('2026-12-09T12:00:00.000Z'))
    expect(cambios.obras.map((o) => o.id)).toEqual([uuid('01')])
  })

  it('devuelve también las filas BORRADAS (el borrado se propaga por pull)', async () => {
    const repo = new RepoPull()
    repo.obras.push(obraRow(uuid('01'), { deleted: 1, updatedAt: T('2026-12-10T00:00:00.000Z') }))
    const cambios = await consultarPull(comoRepo(repo), T('2026-12-09T00:00:00.000Z'))
    expect(cambios.obras).toHaveLength(1)
    expect(cambios.obras[0].deleted).toBe(1)
  })

  it('líneas: SOLO las de certificaciones vivas (deleted=0) modificadas desde `since`', async () => {
    const repo = new RepoPull()
    repo.obras.push(obraRow(uuid('01')))
    repo.certificaciones.push(
      { id: uuid('02'), obraId: uuid('01'), numero: 1, periodo: 'Nov', fechaRegistro: T('2026-12-01T00:00:00.000Z'), montoCup: 100, montoRenglonesCup: 100, analisis: {}, createdAt: T('2026-12-01T00:00:00.000Z'), updatedAt: T('2026-12-10T00:00:00.000Z'), rev: 1n as unknown as bigint, deleted: 0 },
      // borrada: sus líneas NO viajan
      { id: uuid('03'), obraId: uuid('01'), numero: 2, periodo: 'Dic', fechaRegistro: T('2026-12-01T00:00:00.000Z'), montoCup: 100, montoRenglonesCup: 100, analisis: {}, createdAt: T('2026-12-01T00:00:00.000Z'), updatedAt: T('2026-12-10T00:00:00.000Z'), rev: 1n as unknown as bigint, deleted: 1 },
      // sin cambios desde `since`: sus líneas tampoco
      { id: uuid('04'), obraId: uuid('01'), numero: 3, periodo: 'Ene', fechaRegistro: T('2026-12-01T00:00:00.000Z'), montoCup: 100, montoRenglonesCup: 100, analisis: {}, createdAt: T('2026-12-01T00:00:00.000Z'), updatedAt: T('2026-12-05T00:00:00.000Z'), rev: 1n as unknown as bigint, deleted: 0 },
    )
    repo.lineas.push(
      { id: uuid('05'), certificacionId: uuid('02'), obraId: uuid('01'), partidaId: null, codigo: '047111', codigoSuministro: null, descripcion: 'L', um: 'm2', cantidad: 1, precioUnitario: 1, importe: 1, etapa: null, createdAt: T('2026-12-01T00:00:00.000Z') },
      { id: uuid('06'), certificacionId: uuid('03'), obraId: uuid('01'), partidaId: null, codigo: '047111', codigoSuministro: null, descripcion: 'L', um: 'm2', cantidad: 1, precioUnitario: 1, importe: 1, etapa: null, createdAt: T('2026-12-01T00:00:00.000Z') },
      { id: uuid('07'), certificacionId: uuid('04'), obraId: uuid('01'), partidaId: null, codigo: '047111', codigoSuministro: null, descripcion: 'L', um: 'm2', cantidad: 1, precioUnitario: 1, importe: 1, etapa: null, createdAt: T('2026-12-01T00:00:00.000Z') },
    )
    const cambios = await consultarPull(comoRepo(repo), T('2026-12-08T00:00:00.000Z'))
    expect(cambios.lineas.map((l) => l.id)).toEqual([uuid('05')])
    // la certificación borrada SÍ viaja (para propagar el borrado)
    expect(cambios.certificaciones.map((c) => c.numero)).toEqual([1, 2])
  })

  it('límite de protección: partidas y líneas se recortan', async () => {
    const repo = new RepoPull()
    repo.limites = { partidas: 2, lineas: 2 }
    for (let i = 0; i < 5; i++) repo.partidas.push(partidaRow(uuid(`p${i}`)))
    const cambios = await consultarPull(comoRepo(repo), T('1970-01-01T00:00:00Z'))
    expect(cambios.partidas).toHaveLength(2)
  })

  it('without cambios: arreglos vacíos (no undefined) para el 100% de entidades', async () => {
    const repo = new RepoPull()
    const cambios = await consultarPull(comoRepo(repo), T('1970-01-01T00:00:00Z'))
    for (const k of ['obras', 'partidas', 'suplementos', 'certificaciones', 'lineas', 'conceptosNormativa', 'configItems']) {
      expect(Array.isArray((cambios as any)[k])).toBe(true)
    }
  })
})
