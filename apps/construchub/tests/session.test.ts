/**
 * Tests de la sesión server-side (src/infrastructure/auth/session.ts):
 * el endurecimiento SEC-05 — cada sesión lleva jti, se verifica contra
 * BD en CADA petición, y el rol devuelto es el VIGENTE (un downgrade
 * surte efecto al instante). Cookie y BD simuladas; el JWT es real.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const cookieStore = { get: vi.fn(), set: vi.fn(), delete: vi.fn() }
vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => cookieStore),
}))

const dbMock = vi.hoisted(() => ({
  sesion: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
  },
  usuario: { findUnique: vi.fn() },
}))
vi.mock('@/lib/db', () => ({ db: dbMock }))

import { obtenerSesionActual, tienePermiso, SESSION_COOKIE } from '@/infrastructure/auth/session'
import { generarToken } from '@/infrastructure/auth'
import type { SesionUsuario, RolUsuario } from '@suite/modulo-construchub/domain/types'

const payload = {
  usuarioId: 'u-1',
  nombre: 'E2E Tester',
  rol: 'USUARIO',
  ejercicioId: 'ejer-1',
  ejercicioAnio: 2026,
  jti: 'jti-1',
}

beforeEach(() => {
  vi.clearAllMocks()
  cookieStore.get.mockReset().mockReturnValue(undefined)
})

describe('obtenerSesionActual (SEC-05)', () => {
  it('sin cookie → null sin tocar la BD', async () => {
    expect(await obtenerSesionActual()).toBeNull()
    expect(dbMock.sesion.findUnique).not.toHaveBeenCalled()
  })

  it('token basura → null (fail-closed)', async () => {
    cookieStore.get.mockReturnValue({ value: 'no-es-un-jwt' })
    expect(await obtenerSesionActual()).toBeNull()
  })

  it('token VIEJO sin jti (pre-endurecimiento) → null', async () => {
    const viejo = generarToken({ ...payload, jti: undefined })
    cookieStore.get.mockReturnValue({ value: viejo })
    expect(await obtenerSesionActual()).toBeNull()
    expect(dbMock.sesion.findUnique).not.toHaveBeenCalled()
  })

  it('sesión REVOCADA (sin fila en BD) → null', async () => {
    cookieStore.get.mockReturnValue({ value: generarToken(payload) })
    dbMock.sesion.findUnique.mockResolvedValue(null)
    expect(await obtenerSesionActual()).toBeNull()
  })

  it('sesión EXPIRADA en BD → null', async () => {
    cookieStore.get.mockReturnValue({ value: generarToken(payload) })
    dbMock.sesion.findUnique.mockResolvedValue({
      usuarioId: 'u-1',
      ejercicioId: 'ejer-1',
      expiresAt: new Date(Date.now() - 60_000),
    })
    expect(await obtenerSesionActual()).toBeNull()
  })

  it('usuario DESACTIVADO → null (baja instantánea)', async () => {
    cookieStore.get.mockReturnValue({ value: generarToken(payload) })
    dbMock.sesion.findUnique.mockResolvedValue({
      usuarioId: 'u-1',
      ejercicioId: 'ejer-1',
      expiresAt: new Date(Date.now() + 60_000),
    })
    dbMock.usuario.findUnique.mockResolvedValue(null)
    expect(await obtenerSesionActual()).toBeNull()
  })

  it('happy path: devuelve la sesión con el rol VIGENTE de la BD', async () => {
    // El token se firmó con rol USUARIO, pero la BD dice que ya es DUEÑO:
    // el downgrade/upgrade surte efecto al instante (SEC-05).
    cookieStore.get.mockReturnValue({ value: generarToken(payload) })
    dbMock.sesion.findUnique.mockResolvedValue({
      usuarioId: 'u-1',
      ejercicioId: 'ejer-renovada',
      expiresAt: new Date(Date.now() + 60_000),
    })
    dbMock.usuario.findUnique.mockResolvedValue({ activo: true, rol: 'DUEÑO', nombre: 'E2E Tester' })

    const s: SesionUsuario | null = await obtenerSesionActual()
    expect(s).not.toBeNull()
    expect(s!.rol).toBe('DUEÑO' as RolUsuario)
    // El ejercicio se lee de la FILA de sesión (fuente renovada), no del token.
    expect(s!.ejercicioId).toBe('ejer-renovada')
    expect(s!.usuarioId).toBe('u-1')
  })
})

describe('tienePermiso', () => {
  const s = sesion()
  function sesion(): SesionUsuario {
    return {
      usuarioId: 'u',
      nombre: 'x',
      rol: 'USUARIO',
      ejercicioId: null,
      ejercicioAnio: null,
    }
  }

  it('rol en la lista → true', () => {
    expect(tienePermiso(s, ['USUARIO'] as RolUsuario[])).toBe(true)
  })

  it('rol fuera de la lista → false', () => {
    expect(tienePermiso(s, ['DUEÑO'] as RolUsuario[])).toBe(false)
  })
})

it('SESSION_COOKIE es la cookie esperada por el cliente', () => {
  expect(SESSION_COOKIE).toBe('construchub_session')
})
