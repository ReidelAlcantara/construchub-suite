/**
 * Tests de la identidad de plataforma (F-D.1):
 *   - resolverPuentePlataforma: las 5 reglas del puente Better Auth →
 *     Usuario legacy (SEC-05 íntegro en la pila nueva).
 *   - plataformaConfigurada: fail-closed sin secreto / con secreto corto.
 *   - validarCredencialesPlataforma + hasheado scrypt de Better Auth.
 *   - darCredencialesPlataforma: alta administrativa con pinHash
 *     espejado y re-emisión que revoca lo previo.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const dbMock = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    delete: vi.fn().mockResolvedValue({}),
  },
  account: { create: vi.fn(), deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
  session: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
  twoFactor: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
  sesion: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
}))
vi.mock('@/lib/db', () => ({ db: dbMock }))

import {
  resolverPuentePlataforma,
  validarCredencialesPlataforma,
  darCredencialesPlataforma,
  hashearContrasenaPlataforma,
  verificarContrasenaPlataforma,
  plataformaConfigurada,
  SECRETO_PLATAFORMA_ENV,
  type PuentePlataforma,
} from '@/infrastructure/auth/plataforma'

const PUENTE_OK: PuentePlataforma = {
  user: { activo: true, usuarioLegadoId: 'u-1' },
  session: { id: 'ses-plat-1', expiresAt: new Date(Date.now() + 60_000) },
}

const LEGADO_OK = { activo: true, rol: 'USUARIO', nombre: 'E2E Tester' }
const EJERCICIO = { id: 'ejer-1', anio: 2026 }

beforeEach(() => {
  vi.clearAllMocks()
  delete process.env[SECRETO_PLATAFORMA_ENV]
  // Los mocks devuelven promesas SIEMPRE (los .catch del código real lo exigen).
  dbMock.user.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
    return { id: data.id }
  })
  dbMock.user.delete.mockResolvedValue({})
  dbMock.user.findUnique.mockResolvedValue(null)
  dbMock.account.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
    return { id: (data.id as string) ?? 'acc-1' }
  })
  dbMock.account.deleteMany.mockResolvedValue({ count: 0 })
  dbMock.session.deleteMany.mockResolvedValue({ count: 0 })
  dbMock.twoFactor.deleteMany.mockResolvedValue({ count: 0 })
  dbMock.sesion.deleteMany.mockResolvedValue({ count: 0 })
})

describe('plataformaConfigurada (fail-closed)', () => {
  it('sin secreto → false (la plataforma queda apagada; el PIN sigue vivo)', () => {
    expect(plataformaConfigurada()).toBe(false)
  })

  it('secreto corto → false (nunca un secreto débil silencioso)', () => {
    process.env[SECRETO_PLATAFORMA_ENV] = 'corto'
    expect(plataformaConfigurada()).toBe(false)
  })

  it('secreto ≥32 → true', () => {
    process.env[SECRETO_PLATAFORMA_ENV] = 'a'.repeat(32)
    expect(plataformaConfigurada()).toBe(true)
  })
})

describe('resolverPuentePlataforma (SEC-05 en la pila nueva)', () => {
  it('sesión válida: rol VIGENTE del legado, jti = sesión de plataforma', () => {
    const r = resolverPuentePlataforma(PUENTE_OK, LEGADO_OK, { ejercicioId: 'ejer-1' }, EJERCICIO)
    expect(r).not.toBeNull()
    expect(r!.usuarioId).toBe('u-1')
    expect(r!.nombre).toBe('E2E Tester')
    expect(r!.rol).toBe('USUARIO')
    expect(r!.jti).toBe('ses-plat-1')
    expect(r!.ejercicioId).toBe('ejer-1')
    expect(r!.ejercicioAnio).toBe(2026)
  })

  it('usuario de plataforma inactivo → null (cierre suave)', () => {
    const r = resolverPuentePlataforma(
      { ...PUENTE_OK, user: { activo: false, usuarioLegadoId: 'u-1' } },
      LEGADO_OK,
      null,
      EJERCICIO,
    )
    expect(r).toBeNull()
  })

  it('sin vínculo legacy (usuarioLegadoId null) → null', () => {
    const r = resolverPuentePlataforma(
      { ...PUENTE_OK, user: { activo: true, usuarioLegadoId: null } },
      LEGADO_OK,
      null,
      EJERCICIO,
    )
    expect(r).toBeNull()
  })

  it('legado inexistente o inactivo → null (SEC-05 en ambos lados)', () => {
    expect(resolverPuentePlataforma(PUENTE_OK, null, null, EJERCICIO)).toBeNull()
    expect(
      resolverPuentePlataforma(PUENTE_OK, { ...LEGADO_OK, activo: false }, null, EJERCICIO),
    ).toBeNull()
  })

  it('sesión de plataforma expirada → null', () => {
    const r = resolverPuentePlataforma(
      {
        user: PUENTE_OK.user,
        session: { id: 's', expiresAt: new Date(Date.now() - 1_000) },
      },
      LEGADO_OK,
      null,
      EJERCICIO,
    )
    expect(r).toBeNull()
  })

  it('sin fila de ejercicio: cae al ejercicio activo', () => {
    const r = resolverPuentePlataforma(PUENTE_OK, LEGADO_OK, null, EJERCICIO)
    expect(r!.ejercicioId).toBe('ejer-1')
    expect(r!.ejercicioAnio).toBe(2026)
  })

  it('rol del LEGADO manda: un downgrade surte efecto al instante', () => {
    const r = resolverPuentePlataforma(
      PUENTE_OK,
      { activo: true, rol: 'DUEÑO', nombre: 'Jefe' },
      null,
      EJERCICIO,
    )
    expect(r!.rol).toBe('DUEÑO')
  })
})

describe('validarCredencialesPlataforma', () => {
  it('correo inválido → error humano', () => {
    expect(validarCredencialesPlataforma({ correo: 'no-es-correo', contrasena: '12345678' })).toContain('correo')
  })

  it('contraseña corta → error (mínimo 8, como el envoltorio)', () => {
    expect(validarCredencialesPlataforma({ correo: 'a@b.cu', contrasena: '1234567' })).toContain('8')
  })

  it('forma válida → null', () => {
    expect(validarCredencialesPlataforma({ correo: 'reidel@b.cu', contrasena: '12345678' })).toBeNull()
  })
})

describe('hasheado de contraseña (scrypt de Better Auth)', () => {
  it('roundtrip: el hash nunca es la contraseña y el correcto verifica', async () => {
    const hash = await hashearContrasenaPlataforma('MiClave2026!')
    expect(hash).not.toBe('MiClave2026!')
    expect(await verificarContrasenaPlataforma(hash, 'MiClave2026!')).toBe(true)
    expect(await verificarContrasenaPlataforma(hash, 'otra-clave')).toBe(false)
  })
})

describe('darCredencialesPlataforma (alta administrativa)', () => {
  it('crea user + cuenta credential con pinHash espejado y rol del legado', async () => {
    const { id } = await darCredencialesPlataforma(
      { id: 'u-1', nombre: 'Reidel', rol: 'DUEÑO', pinHash: '$2b$hash-pin' },
      { correo: 'reidel@construchub.cu', contrasena: 'ClaveFuerte1!' },
    )

    expect(id).toBeTruthy()
    const userCall = dbMock.user.create.mock.calls[0][0].data
    expect(userCall.email).toBe('reidel@construchub.cu')
    expect(userCall.rol).toBe('DUEÑO')
    expect(userCall.usuarioLegadoId).toBe('u-1')
    expect(userCall.pinHash).toBe('$2b$hash-pin')
    expect(userCall.emailVerified).toBe(true)
    // Hallazgo n.º 5 del informe de integraciones (sesión 33): el
    // alta estampa el plan EXPLÍCITO — la prueba de 30 días corre
    // desde el alta, no desde el default de la columna.
    expect(userCall.plan).toBe('PRUEBA_30')
    expect(userCall.planPruebaDesde).toBeInstanceOf(Date)

    const accCall = dbMock.account.create.mock.calls[0][0].data
    expect(accCall.providerId).toBe('credential')
    expect(accCall.userId).toBe(id)
    expect(accCall.password).not.toBe('ClaveFuerte1!')
    expect(await verificarContrasenaPlataforma(accCall.password, 'ClaveFuerte1!')).toBe(true)
  })

  it('re-emisión: la identidad previa muere con sus sesiones, 2FA y cuentas', async () => {
    dbMock.user.findUnique.mockResolvedValueOnce({ id: 'previo-1' })

    await darCredencialesPlataforma(
      { id: 'u-1', nombre: 'Reidel', rol: 'USUARIO', pinHash: 'x' },
      { correo: 'reidel@construchub.cu', contrasena: 'ClaveFuerte2!' },
    )

    expect(dbMock.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'previo-1' } })
    expect(dbMock.twoFactor.deleteMany).toHaveBeenCalledWith({ where: { userId: 'previo-1' } })
    expect(dbMock.account.deleteMany).toHaveBeenCalledWith({ where: { userId: 'previo-1' } })
    expect(dbMock.user.delete).toHaveBeenCalledWith({ where: { id: 'previo-1' } })
    expect(dbMock.user.create).toHaveBeenCalled()
  })
})
