/**
 * ============================================================================
 * SUPERFICIE HTTP DE /api/sync (F-B.6) — seguridad F-0.1 intacta
 * ============================================================================
 * F-D.2: los handlers son route handlers de Next (Request/Response); la
 * defensa de F-0.1 se ejercita con la MISMA forma de casos:
 *   - sin SYNC_SERVICE_SECRET → 503 fail-closed, sin tocar la BD
 *   - con la variable y cabecera incorrecta → 401
 *   - lote vacío → { applied: 0, results: [] }
 *   - pull con since inválido → 400
 * La autorización valida ANTES del import perezoso de Prisma, así que
 * la prueba corre sin base de datos — exactamente la defensa original.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { POST as push } from '../app/api/sync/push/route'
import { GET as pull } from '../app/api/sync/pull/route'

const SECRETO = 'secreto-de-prueba-0123456789abcdef'

function peticion(
  url: string,
  { metodo, secreto, cuerpo }: { metodo?: string; secreto?: string; cuerpo?: unknown } = {},
) {
  return new Request(`http://localhost${url}`, {
    method: metodo ?? 'GET',
    headers: {
      ...(secreto !== undefined ? { 'x-sync-secret': secreto } : {}),
      ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(cuerpo !== undefined ? { body: JSON.stringify(cuerpo) } : {}),
  })
}

describe('superficie HTTP de /api/sync (F-0.1)', () => {
  const origEnv = process.env.SYNC_SERVICE_SECRET

  beforeEach(() => {
    delete process.env.SYNC_SERVICE_SECRET
    delete process.env.DATABASE_URL
  })

  afterEach(() => {
    if (origEnv === undefined) delete process.env.SYNC_SERVICE_SECRET
    else process.env.SYNC_SERVICE_SECRET = origEnv
  })

  it('push sin SYNC_SERVICE_SECRET → 503 fail-closed', async () => {
    const res = await push(peticion('/api/sync/push', { metodo: 'POST', cuerpo: { ops: [] } }))
    expect(res.status).toBe(503)
    const data = await res.json()
    expect(data.error).toContain('fail-closed')
  })

  it('pull sin SYNC_SERVICE_SECRET → 503 fail-closed', async () => {
    const res = await pull(peticion('/api/sync/pull', { metodo: 'GET' }))
    expect(res.status).toBe(503)
  })

  it('push con credencial incorrecta → 401', async () => {
    process.env.SYNC_SERVICE_SECRET = SECRETO
    const res = await push(
      peticion('/api/sync/push', { metodo: 'POST', secreto: 'otra-cosa', cuerpo: { ops: [] } }),
    )
    expect(res.status).toBe(401)
  })

  it('pull con credencial incorrecta → 401', async () => {
    process.env.SYNC_SERVICE_SECRET = SECRETO
    const res = await pull(peticion('/api/sync/pull?since=x', { metodo: 'GET', secreto: 'mal' }))
    expect(res.status).toBe(401)
  })

  it('push con lote vacío → { applied: 0, results: [] } (sin BD)', async () => {
    process.env.SYNC_SERVICE_SECRET = SECRETO
    // DATABASE_URL ausente: si el lote no estuviera corto-circuitado,
    // respondería 500 — así se prueba que el vacío nunca toca la BD.
    const res = await push(
      peticion('/api/sync/push', { metodo: 'POST', secreto: SECRETO, cuerpo: { ops: [] } }),
    )
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ applied: 0, results: [] })
  })

  it('pull con since inválido → 400', async () => {
    process.env.SYNC_SERVICE_SECRET = SECRETO
    process.env.DATABASE_URL = 'postgresql://no@localhost/nada'
    const res = await pull(
      peticion('/api/sync/pull?since=no-es-fecha', { metodo: 'GET', secreto: SECRETO }),
    )
    expect(res.status).toBe(400)
  })
})
