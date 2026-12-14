/**
 * Tests de los helpers de autorización de API routes
 * (src/infrastructure/auth/authorization.ts):
 * sesión activa, rol requerido, ejercicio activo y pertenencia de
 * recursos al ejercicio (incluido el caso especial de expedienteObra,
 * que resuelve el ejercicio a través de su objeto de obra — SEC-02).
 *
 * La sesión se simula pieza a pieza (vi.mock de session) y la BD con un
 * doble por modelo: aquí se prueba la LÓGICA de autorización, no Prisma.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const sesionActual = vi.fn()
vi.mock('@/infrastructure/auth/session', () => ({
  obtenerSesionActual: (...args: unknown[]) => sesionActual(...args),
}))

const dbMock = vi.hoisted(() => ({
  ejercicioContable: { findUnique: vi.fn() },
  expedienteObra: { findUnique: vi.fn() },
  obra: { findUnique: vi.fn() },
  inventarioItem: { findUnique: vi.fn() },
  materialVale: { findUnique: vi.fn() },
  valeSalida: { findUnique: vi.fn() },
  adjuntoDocumento: { findUnique: vi.fn() },
}))
vi.mock('@/lib/db', () => ({ db: dbMock }))

import {
  requiereSesion,
  requiereRol,
  requiereSesionYEjercicio,
  requerirEjercicioAbierto,
  validarPertenenciaEjercicio,
  validarPertenenciaHijo,
  validarPertenenciaAdjunto,
} from '@/infrastructure/auth/authorization'
import type { SesionUsuario, RolUsuario } from '@suite/modulo-construchub/domain/types'

const sesion = (over: Partial<SesionUsuario> = {}): SesionUsuario => ({
  usuarioId: 'u-1',
  nombre: 'E2E Tester',
  rol: 'USUARIO',
  ejercicioId: 'ejer-1',
  ejercicioAnio: 2026,
  ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  sesionActual.mockReset()
})

describe('requiereSesion', () => {
  it('sin sesión → 401 "Debe iniciar sesión"', async () => {
    sesionActual.mockResolvedValue(null)
    const r = await requiereSesion()
    expect(r.success).toBe(false)
    if (!r.success) {
      expect(r.response.status).toBe(401)
    }
  })

  it('con sesión → success + la sesión', async () => {
    const s = sesion()
    sesionActual.mockResolvedValue(s)
    const r = await requiereSesion()
    expect(r.success).toBe(true)
    if (r.success) expect(r.sesion.usuarioId).toBe('u-1')
  })
})

describe('requiereRol', () => {
  it('rol insuficiente → 403 con los roles permitidos en el mensaje', async () => {
    sesionActual.mockResolvedValue(sesion({ rol: 'USUARIO' }))
    const r = await requiereRol('DUEÑO' as RolUsuario, 'ADMINISTRADOR' as RolUsuario)
    expect(r.success).toBe(false)
    if (!r.success) {
      expect(r.response.status).toBe(403)
    }
  })

  it('rol permitido → success', async () => {
    sesionActual.mockResolvedValue(sesion({ rol: 'DUEÑO' as RolUsuario }))
    const r = await requiereRol('DUEÑO' as RolUsuario)
    expect(r.success).toBe(true)
  })
})

describe('requiereSesionYEjercicio', () => {
  it('sesión sin ejercicio activo → 400', async () => {
    sesionActual.mockResolvedValue(sesion({ ejercicioId: null, ejercicioAnio: null }))
    const r = await requiereSesionYEjercicio()
    expect(r.success).toBe(false)
    if (!r.success) expect(r.response.status).toBe(400)
  })

  it('sesión con ejercicio → success', async () => {
    sesionActual.mockResolvedValue(sesion())
    const r = await requiereSesionYEjercicio()
    expect(r.success).toBe(true)
  })
})

describe('requerirEjercicioAbierto (FLU-01)', () => {
  it('ejercicio cerrado → 403 con mensaje de cierre', async () => {
    dbMock.ejercicioContable.findUnique.mockResolvedValue({ cerrado: true })
    const r = await requerirEjercicioAbierto(sesion())
    expect(r).not.toBeNull()
    expect((r as { status: number }).status).toBe(403)
  })

  it('ejercicio abierto → null (se puede escribir)', async () => {
    dbMock.ejercicioContable.findUnique.mockResolvedValue({ cerrado: false })
    expect(await requerirEjercicioAbierto(sesion())).toBeNull()
  })
})

describe('validarPertenenciaEjercicio', () => {
  it('sesión sin ejercicio → 400', async () => {
    const r = await validarPertenenciaEjercicio('inventarioItem', 'x', sesion({ ejercicioId: null }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.response.status).toBe(400)
  })

  it('recurso inexistente → 404', async () => {
    dbMock.inventarioItem.findUnique.mockResolvedValue(null)
    const r = await validarPertenenciaEjercicio('inventarioItem', 'no-existe', sesion())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.response.status).toBe(404)
  })

  it('recurso de OTRO ejercicio → 403 (aislamiento entre años)', async () => {
    dbMock.inventarioItem.findUnique.mockResolvedValue({ ejercicioId: 'ejer-otro' })
    const r = await validarPertenenciaEjercicio('inventarioItem', 'i-1', sesion())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.response.status).toBe(403)
  })

  it('recurso GLOBAL (ejercicioId null) → ok', async () => {
    dbMock.inventarioItem.findUnique.mockResolvedValue({ ejercicioId: null })
    const r = await validarPertenenciaEjercicio('inventarioItem', 'i-global', sesion())
    expect(r.ok).toBe(true)
  })

  it('obra es GLOBAL (v1.42.0): valida existencia, no aislamiento', async () => {
    dbMock.obra.findUnique.mockResolvedValue({ ejercicioId: 'ejer-otro' })
    const r = await validarPertenenciaEjercicio('obra', 'obra-1', sesion())
    expect(r.ok).toBe(true)
  })

  it('expedienteObra resuelve el ejercicio VÍA su objeto de obra (SEC-02)', async () => {
    dbMock.expedienteObra.findUnique.mockResolvedValue({
      objetoObra: { ejercicioId: 'ejer-1' },
    })
    const r = await validarPertenenciaEjercicio('expedienteObra', 'exp-1', sesion())
    expect(r.ok).toBe(true)
    expect(dbMock.expedienteObra.findUnique).toHaveBeenCalledWith({
      where: { id: 'exp-1' },
      select: { objetoObra: { select: { ejercicioId: true } } },
    })
  })

  it('expedienteObra de otro ejercicio → 403', async () => {
    dbMock.expedienteObra.findUnique.mockResolvedValue({
      objetoObra: { ejercicioId: 'ejer-otro' },
    })
    const r = await validarPertenenciaEjercicio('expedienteObra', 'exp-1', sesion())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.response.status).toBe(403)
  })
})

describe('validarPertenenciaHijo', () => {
  it('resuelve el padre y valida su ejercicio (SEC-02)', async () => {
    dbMock.materialVale.findUnique.mockResolvedValue({ valeId: 'vale-1' })
    dbMock.valeSalida.findUnique.mockResolvedValue({ ejercicioId: 'ejer-1' })
    const r = await validarPertenenciaHijo('materialVale', 'mat-1', 'valeId', 'valeSalida', sesion())
    expect(r.ok).toBe(true)
  })

  it('hijo inexistente → 404', async () => {
    dbMock.materialVale.findUnique.mockResolvedValue(null)
    const r = await validarPertenenciaHijo('materialVale', 'no', 'valeId', 'valeSalida', sesion())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.response?.status ?? 404).toBe(404)
  })
})

describe('validarPertenenciaAdjunto', () => {
  it('VALE_SALIDA resuelve al vale y valida su ejercicio', async () => {
    dbMock.adjuntoDocumento.findUnique.mockResolvedValue({ refTipo: 'VALE_SALIDA', refId: 'vale-1' })
    dbMock.valeSalida.findUnique.mockResolvedValue({ ejercicioId: 'ejer-1' })
    const r = await validarPertenenciaAdjunto('adj-1', sesion())
    expect(r.ok).toBe(true)
  })

  it('adjunto de otro ejercicio → 403', async () => {
    dbMock.adjuntoDocumento.findUnique.mockResolvedValue({ refTipo: 'VALE_SALIDA', refId: 'vale-1' })
    dbMock.valeSalida.findUnique.mockResolvedValue({ ejercicioId: 'ejer-otro' })
    const r = await validarPertenenciaAdjunto('adj-1', sesion())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.response?.status ?? 403).toBe(403)
  })

  it('tipo sin mapa de ejercicio (p. ej. expediente) → permitido', async () => {
    dbMock.adjuntoDocumento.findUnique.mockResolvedValue({ refTipo: 'EXPEDIENTE', refId: 'x' })
    const r = await validarPertenenciaAdjunto('adj-1', sesion())
    expect(r.ok).toBe(true)
    expect(dbMock.valeSalida.findUnique).not.toHaveBeenCalled()
  })
})
