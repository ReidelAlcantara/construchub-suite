/**
 * Tests del contrato fail-closed del shell (F-D.3): sin secreto no hay
 * plataforma — y el módulo público sigue servible.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { plataformaConfigurada, SECRETO_ENV } from '@/infraestructura/auth'

describe('plataformaConfigurada (fail-closed)', () => {
  const original = process.env[SECRETO_ENV]

  beforeEach(() => delete process.env[SECRETO_ENV])
  afterEach(() => {
    if (original !== undefined) process.env[SECRETO_ENV] = original
  })

  it('sin secreto → false (503 en toda la API de auth)', () => {
    expect(plataformaConfigurada()).toBe(false)
  })

  it('secreto corto → false (nunca un secreto débil silencioso)', () => {
    process.env[SECRETO_ENV] = 'corto'
    expect(plataformaConfigurada()).toBe(false)
  })

  it('secreto ≥32 → true', () => {
    process.env[SECRETO_ENV] = 'a'.repeat(32)
    expect(plataformaConfigurada()).toBe(true)
  })
})
