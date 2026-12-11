/**
 * Tests del guardián de arranque de JWT_SECRET
 * (src/infrastructure/auth/index.ts): sin secreto o con uno corto (<32),
 * el módulo se niega a cargar. NO hay fallback — mejor app muerta que
 * tokens firmables por cualquiera con el código.
 *
 * El guardián corre al IMPORTAR el módulo, así que estos tests lo importan
 * dinámicamente tras manipular el entorno (vi.resetModules para re-evaluar).
 */
import { describe, it, expect, vi } from 'vitest'

describe('guardián de JWT_SECRET', () => {
  it('sin secreto definido, la importación falla con mensaje claro', async () => {
    const previo = process.env.JWT_SECRET
    delete process.env.JWT_SECRET
    vi.resetModules()
    await expect(import('@/infrastructure/auth')).rejects.toThrow(/JWT_SECRET/)
    process.env.JWT_SECRET = previo
    vi.resetModules()
  })

  it('con un secreto de menos de 32 caracteres, también falla', async () => {
    const previo = process.env.JWT_SECRET
    process.env.JWT_SECRET = 'corto'
    vi.resetModules()
    await expect(import('@/infrastructure/auth')).rejects.toThrow(/32/)
    process.env.JWT_SECRET = previo
    vi.resetModules()
  })

  it('con un secreto válido (≥32), el módulo carga', async () => {
    // El secreto de 32+ caracteres lo pone vitest.config (test.env);
    // se verifica explícitamente para que este test no dependa de la
    // configuración por accidente.
    expect(process.env.JWT_SECRET!.length).toBeGreaterThanOrEqual(32)
    const mod = await import('@/infrastructure/auth')
    expect(typeof mod.generarToken).toBe('function')
  })
})
