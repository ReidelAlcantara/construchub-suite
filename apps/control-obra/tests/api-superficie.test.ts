/**
 * ============================================================================
 * SUPERFICIE HTTP DE /api/sync (F-B.6) — seguridad F-0.1 intacta
 * ============================================================================
 * El handler real (push.ts / pull.ts) se ejercita con req/res de mentira:
 * method/credencial/BD se validan ANTES de cargar el repositorio Prisma
 * (import perezoso), así que la autorización de servicio se prueba sin
 * base de datos — exactamente la defensa que fijó la F-0.1:
 *   - sin SYNC_SERVICE_SECRET → 503 fail-closed, sin tocar la BD
 *   - con la variable y cabecera incorrecta → 401
 *   - lote vacío → { applied: 0, results: [] }
 *   - pull con since inválido → 400
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import pushHandler from '../api/sync/push'
import pullHandler from '../api/sync/pull'

const SECRETO = 'secreto-de-prueba-0123456789abcdef'

interface ResFake {
  statusCode: number
  body: any
  headers: Record<string, string>
  status(c: number): ResFake
  json(o: any): ResFake
  setHeader(k: string, v: string): void
}

function resFake(): ResFake {
  const r: ResFake = {
    statusCode: 0, body: null, headers: {},
    status(c: number) { r.statusCode = c; return r },
    json(o: any) { r.body = o; return r },
    setHeader(k: string, v: string) { r.headers[k] = v },
  }
  return r
}

const reqPush = (over: Record<string, any> = {}) => ({
  method: 'POST',
  headers: { 'x-sync-secret': SECRETO, 'content-type': 'application/json' },
  body: { ops: [] },
  ...over,
})

const reqPull = (over: Record<string, any> = {}) => ({
  method: 'GET',
  headers: { 'x-sync-secret': SECRETO },
  query: { since: '2026-12-01T00:00:00Z' },
  ...over,
})

describe('push · superficie HTTP', () => {
  const envOriginal = { ...process.env }

  beforeEach(() => {
    process.env.SYNC_SERVICE_SECRET = SECRETO
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test'
  })
  afterEach(() => {
    process.env.SYNC_SERVICE_SECRET = envOriginal.SYNC_SERVICE_SECRET
    process.env.DATABASE_URL = envOriginal.DATABASE_URL
  })

  it('GET → 405 con Allow: POST', async () => {
    const res = resFake()
    await pushHandler({ ...reqPush(), method: 'GET' } as any, res as any)
    expect(res.statusCode).toBe(405)
    expect(res.headers.Allow).toBe('POST')
  })

  it('sin SYNC_SERVICE_SECRET → 503 fail-closed (no toca la BD)', async () => {
    delete process.env.SYNC_SERVICE_SECRET
    const res = resFake()
    await pushHandler(reqPush() as any, res as any)
    expect(res.statusCode).toBe(503)
    expect(res.body.error).toContain('fail-closed')
  })

  it('credencial incorrecta → 401', async () => {
    const res = resFake()
    await pushHandler(reqPush({ headers: { 'x-sync-secret': 'otra-cosa' } }) as any, res as any)
    expect(res.statusCode).toBe(401)
  })

  it('sin cabecera → 401', async () => {
    const res = resFake()
    await pushHandler(reqPush({ headers: {} }) as any, res as any)
    expect(res.statusCode).toBe(401)
  })

  it('lote vacío → 200 { applied: 0, results: [] } sin tocar la BD', async () => {
    const res = resFake()
    await pushHandler(reqPush() as any, res as any)
    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({ applied: 0, results: [] })
  })

  it('sin DATABASE_URL (con credencial) → 500', async () => {
    delete process.env.DATABASE_URL
    const res = resFake()
    await pushHandler(reqPush({ body: { ops: [{ opId: 'x', entity: 'obra', entityId: '00000000-0000-4000-8000-000000000001', action: 'upsert', data: { id: '00000000-0000-4000-8000-000000000001' } }] } }) as any, res as any)
    expect(res.statusCode).toBe(500)
    expect(res.body.error).toContain('DATABASE_URL')
  })

  it('credencial de longitud distinta → 401 (comparación en tiempo constante)', async () => {
    const res = resFake()
    await pushHandler(reqPush({ headers: { 'x-sync-secret': 'corto' } }) as any, res as any)
    expect(res.statusCode).toBe(401)
  })
})

describe('pull · superficie HTTP', () => {
  const envOriginal = { ...process.env }

  beforeEach(() => {
    process.env.SYNC_SERVICE_SECRET = SECRETO
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test'
  })
  afterEach(() => {
    process.env.SYNC_SERVICE_SECRET = envOriginal.SYNC_SERVICE_SECRET
    process.env.DATABASE_URL = envOriginal.DATABASE_URL
  })

  it('POST → 405 con Allow: GET', async () => {
    const res = resFake()
    await pullHandler({ ...reqPull(), method: 'POST' } as any, res as any)
    expect(res.statusCode).toBe(405)
    expect(res.headers.Allow).toBe('GET')
  })

  it('sin SYNC_SERVICE_SECRET → 503 fail-closed', async () => {
    delete process.env.SYNC_SERVICE_SECRET
    const res = resFake()
    await pullHandler(reqPull() as any, res as any)
    expect(res.statusCode).toBe(503)
  })

  it('credencial incorrecta → 401', async () => {
    const res = resFake()
    await pullHandler(reqPull({ headers: { 'x-sync-secret': 'mal' } }) as any, res as any)
    expect(res.statusCode).toBe(401)
  })

  it('since inválido → 400', async () => {
    const res = resFake()
    await pullHandler(reqPull({ query: { since: 'no-fecha' } }) as any, res as any)
    expect(res.statusCode).toBe(400)
    expect(res.body.error).toBe('parámetro since inválido')
  })

  it('sin since → usa el epónimo 1970 (no 400)', async () => {
    // llega hasta el repositorio: 500 de conexión con la URL de prueba,
    // nunca 400 — prueba de que el default del SQL crudo se conserva
    const res = resFake()
    await pullHandler(reqPull({ query: {} }) as any, res as any)
    expect(res.statusCode).not.toBe(400)
    expect(res.statusCode).toBe(500)
  })
})
