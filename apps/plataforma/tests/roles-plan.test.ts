/**
 * Tests del dominio puro de FD-12 (F-E.6): roles por módulo y plan
 * de suscripción (prueba 30 días por cálculo, sin cron) — la misma
 * convención de tests de dominio del shell (auth-fail-closed).
 */
import { describe, it, expect } from 'vitest'
import {
  rolEnModulo,
  estadoPlan,
  transicionPlanValida,
  type PlanSuscripcion,
} from '@/infraestructura/plan/roles-plan'

describe('rolEnModulo (FD-12)', () => {
  it('rol explícito y válido del JSONB manda sobre la herencia', () => {
    const roles = { gestion: 'EDITOR', obra: 'LECTOR', precons: 'ADMIN' }
    expect(rolEnModulo(roles, 'gestion', 'USUARIO')).toBe('EDITOR')
    expect(rolEnModulo(roles, 'obra', 'DUEÑO')).toBe('LECTOR')
    expect(rolEnModulo(roles, 'precons', 'USUARIO')).toBe('ADMIN')
  })

  it('valor no reconocido o null en el módulo → hereda del rol global', () => {
    expect(rolEnModulo({ gestion: 'NO_EXISTE' }, 'gestion', 'USUARIO')).toBe('LECTOR')
    expect(rolEnModulo({ gestion: null }, 'gestion', 'DUEÑO')).toBe('ADMIN')
    expect(rolEnModulo(null, 'gestion', 'USUARIO')).toBe('LECTOR')
  })

  it('herencia: DUEÑO o ADMIN global → ADMIN del módulo; el resto LECTOR', () => {
    expect(rolEnModulo(undefined, 'obra', 'DUEÑO')).toBe('ADMIN')
    expect(rolEnModulo(undefined, 'obra', 'ADMIN')).toBe('ADMIN')
    expect(rolEnModulo(undefined, 'obra', 'USUARIO')).toBe('LECTOR')
    expect(rolEnModulo(undefined, 'obra', undefined)).toBe('LECTOR')
  })
})

describe('estadoPlan (FD-12 — la prueba vence POR CÁLCULO)', () => {
  const hoy = new Date('2026-12-16T12:00:00Z')

  it('ACTIVO → sin cuenta atrás', () => {
    expect(estadoPlan('ACTIVO', null, hoy)).toEqual({
      plan: 'ACTIVO',
      diasRestantes: null,
      vencida: false,
    })
  })

  it('EXPIRADO estampado → vencida', () => {
    expect(estadoPlan('EXPIRADO', new Date('2026-11-01T00:00:00Z'), hoy).vencida).toBe(true)
  })

  it('PRUEBA_30 a los 10 días → 20 restantes', () => {
    const e = estadoPlan('PRUEBA_30', new Date('2026-12-06T12:00:00Z'), hoy)
    expect(e.plan).toBe('PRUEBA_30')
    expect(e.diasRestantes).toBe(20)
    expect(e.vencida).toBe(false)
  })

  it('PRUEBA_30 al día 30 exacto → EXPIRADA en runtime (0 restantes)', () => {
    const e = estadoPlan('PRUEBA_30', new Date('2026-11-16T12:00:00Z'), hoy)
    expect(e.plan).toBe('EXPIRADO')
    expect(e.diasRestantes).toBe(0)
    expect(e.vencida).toBe(true)
  })

  it('sin fecha de inicio (transición) → prueba completa, no vencida', () => {
    const e = estadoPlan('PRUEBA_30', null, hoy)
    expect(e.diasRestantes).toBe(30)
    expect(e.vencida).toBe(false)
  })

  it('fecha ilegible → prueba completa, no vencida', () => {
    const e = estadoPlan('PRUEBA_30', 'no-es-fecha', hoy)
    expect(e.diasRestantes).toBe(30)
    expect(e.vencida).toBe(false)
  })
})

describe('transicionPlanValida (FD-12 — preparada para la pasarela)', () => {
  it('solo se puede pasar a ACTIVO desde PRUEBA o EXPIRADO', () => {
    expect(transicionPlanValida('PRUEBA_30', 'ACTIVO')).toBe(true)
    expect(transicionPlanValida('EXPIRADO', 'ACTIVO')).toBe(true)
  })

  it('ACTIVO no re-activa y ninguna transición baja de plan', () => {
    expect(transicionPlanValida('ACTIVO', 'ACTIVO')).toBe(false)
    const abajo: PlanSuscripcion[] = ['PRUEBA_30', 'EXPIRADO']
    for (const actual of ['PRUEBA_30', 'ACTIVO', 'EXPIRADO'] as PlanSuscripcion[]) {
      for (const nueva of abajo) {
        expect(transicionPlanValida(actual, nueva)).toBe(false)
      }
    }
  })
})
