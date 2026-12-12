/**
 * Tests de la PILA DUAL de sesión (F-D.1): sin cookie JWT legacy, la
 * sesión de plataforma (Better Auth) puentea al Usuario legacy con
 * TODAS las reglas de SEC-05. Cookie/BD/Better Auth simulados.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const cookieStore = new Map<string, { value: string }>()
vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (k: string) => cookieStore.get(k),
    set: vi.fn(),
    delete: (k: string) => cookieStore.delete(k),
  })),
  headers: vi.fn(async () => new Headers()),
}))

const getSessionPlataforma = vi.fn()
const dbMock = vi.hoisted(() => ({
  // user = tabla plataforma_* (F-D.1); usuario = legado de ConstrucHub.
  user: { findUnique: vi.fn() },
  usuario: { findUnique: vi.fn() },
  sesion: { findUnique: vi.fn(), create: vi.fn() },
  ejercicioContable: { findFirst: vi.fn() },
}))
vi.mock('@/lib/db', () => ({ db: dbMock }))

vi.mock('@/infrastructure/auth/plataforma', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/infrastructure/auth/plataforma')>()
  return {
    ...real,
    plataformaConfigurada: vi.fn(() => true),
    obtenerPlataforma: vi.fn(() => ({ api: { getSession: getSessionPlataforma } })),
    revocarSesionesPlataforma: vi.fn(),
  }
})

import { obtenerSesionActual } from '@/infrastructure/auth/session'

beforeEach(() => {
  vi.clearAllMocks()
  cookieStore.clear()
  cookieStore.set('plataforma.session_token', { value: 'token-plataforma' })
})

// La sesión devuelta por Better Auth NO lleva usuarioLegadoId
// (returned:false — pinHash jamás viaja); el puente lo lee de la BD.
const SESION_PLATAFORMA = {
  user: { id: 'plat-1', name: 'E2E Plataforma' },
  session: {
    id: 'ses-plat-9',
    userId: 'plat-1',
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  },
}

describe('obtenerSesionActual — rama de plataforma (F-D.1)', () => {
  it('sesión de plataforma válida puentea al legado con su rol VIGENTE', async () => {
    getSessionPlataforma.mockResolvedValue(SESION_PLATAFORMA)
    dbMock.user.findUnique.mockResolvedValue({ activo: true, usuarioLegadoId: 'u-1' })
    dbMock.usuario.findUnique.mockResolvedValue({ activo: true, rol: 'ADMINISTRADOR', nombre: 'Jefa' })
    dbMock.sesion.findUnique.mockResolvedValue({ ejercicioId: 'ejer-7', expiresAt: new Date() })
    dbMock.ejercicioContable.findFirst.mockResolvedValue({ id: 'ejer-7', anio: 2026 })

    const sesion = await obtenerSesionActual()

    expect(sesion).not.toBeNull()
    expect(sesion!.usuarioId).toBe('u-1')
    expect(sesion!.nombre).toBe('Jefa')
    expect(sesion!.rol).toBe('ADMINISTRADOR')
    expect(sesion!.ejercicioId).toBe('ejer-7')
  })

  it('primera petición: crea la fila legacy perezosa con id = sesión de plataforma', async () => {
    getSessionPlataforma.mockResolvedValue(SESION_PLATAFORMA)
    dbMock.user.findUnique.mockResolvedValue({ activo: true, usuarioLegadoId: 'u-1' })
    dbMock.usuario.findUnique.mockResolvedValue({ activo: true, rol: 'USUARIO', nombre: 'N' })
    dbMock.sesion.findUnique.mockResolvedValue(null)
    dbMock.ejercicioContable.findFirst.mockResolvedValue({ id: 'ejer-1', anio: 2026 })
    dbMock.sesion.create.mockResolvedValue({ id: 'ses-plat-9' })

    await obtenerSesionActual()

    const data = dbMock.sesion.create.mock.calls[0][0].data
    expect(data.id).toBe('ses-plat-9')
    expect(data.usuarioId).toBe('u-1')
    expect(data.token).toContain('ses-plat-9')
  })

  it('legado desactivado → null aunque la sesión de plataforma viva', async () => {
    getSessionPlataforma.mockResolvedValue(SESION_PLATAFORMA)
    dbMock.user.findUnique.mockResolvedValue({ activo: true, usuarioLegadoId: 'u-1' })
    dbMock.usuario.findUnique.mockResolvedValue({ activo: false, rol: 'USUARIO', nombre: 'N' })
    dbMock.sesion.findUnique.mockResolvedValue(null)
    dbMock.ejercicioContable.findFirst.mockResolvedValue(null)

    expect(await obtenerSesionActual()).toBeNull()
  })

  it('sin cookie de plataforma → null sin llamar a Better Auth', async () => {
    cookieStore.clear()
    expect(await obtenerSesionActual()).toBeNull()
    expect(getSessionPlataforma).not.toHaveBeenCalled()
  })

  it('Better Auth sin sesión (cookie muerta) → null', async () => {
    getSessionPlataforma.mockResolvedValue(null)
    expect(await obtenerSesionActual()).toBeNull()
  })

  it('usuario de plataforma inactivo → null (cierre suave de cuenta)', async () => {
    getSessionPlataforma.mockResolvedValue(SESION_PLATAFORMA)
    dbMock.user.findUnique.mockResolvedValue({ activo: false, usuarioLegadoId: 'u-1' })
    dbMock.usuario.findUnique.mockResolvedValue({ activo: true, rol: 'USUARIO', nombre: 'N' })
    dbMock.sesion.findUnique.mockResolvedValue(null)
    dbMock.ejercicioContable.findFirst.mockResolvedValue(null)
    expect(await obtenerSesionActual()).toBeNull()
  })

  it('sin vínculo legacy en la BD → null (returned:false: nunca de la sesión)', async () => {
    getSessionPlataforma.mockResolvedValue(SESION_PLATAFORMA)
    dbMock.user.findUnique.mockResolvedValue({ activo: true, usuarioLegadoId: null })
    dbMock.usuario.findUnique.mockResolvedValue(null)
    dbMock.sesion.findUnique.mockResolvedValue(null)
    dbMock.ejercicioContable.findFirst.mockResolvedValue(null)
    expect(await obtenerSesionActual()).toBeNull()
  })
})
