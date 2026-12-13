/**
 * Tests del changelog: comparación semántica de versiones, cálculo de
 * novedades pendientes por ver y consistencia del propio CHANGELOG.
 */
import { describe, it, expect } from 'vitest'
import { APP_VERSION, CHANGELOG, parseVersion, esVersionMayor, novedadesDesde } from '@suite/modulo-controlobra'

describe('comparación semántica de versiones', () => {
  it('parsea "1.2.0" → [1,2,0] y rellena partes faltantes', () => {
    expect(parseVersion('1.2.0')).toEqual([1, 2, 0])
    expect(parseVersion('2.0')).toEqual([2, 0, 0])
    expect(parseVersion('1')).toEqual([1, 0, 0])
    expect(parseVersion('  1.2.0 ')).toEqual([1, 2, 0])
  })

  it('ignora sufijos de pre-release (-beta.1)', () => {
    expect(parseVersion('1.3.0-beta.1')).toEqual([1, 3, 0])
  })

  it('compara mayor / menor / igual por partes', () => {
    expect(esVersionMayor('1.3.0', '1.2.9')).toBe(true)
    expect(esVersionMayor('2.0.0', '1.9.9')).toBe(true)
    expect(esVersionMayor('1.2.10', '1.2.9')).toBe(true)
    expect(esVersionMayor('1.2.0', '1.2.0')).toBe(false)
    expect(esVersionMayor('1.2.0', '1.3.0')).toBe(false)
    expect(esVersionMayor('1.2.0', '1.2.1')).toBe(false)
  })
})

describe('novedades pendientes por ver', () => {
  it('primera vez (null): solo la versión más reciente', () => {
    const n = novedadesDesde(null)
    expect(n).toHaveLength(1)
    expect(n[0].version).toBe(APP_VERSION)
  })

  it('desde una versión anterior: incluye todas las posteriores, la más nueva primero', () => {
    const n = novedadesDesde('1.0.0')
    expect(n.length).toBeGreaterThanOrEqual(2)
    expect(n[0].version).toBe(APP_VERSION)
    expect(n.every((e) => esVersionMayor(e.version, '1.0.0'))).toBe(true)
  })

  it('desde la versión actual: vacío (nada nuevo que mostrar)', () => {
    expect(novedadesDesde(APP_VERSION)).toHaveLength(0)
  })

  it('desde una versión futura: vacío (no rompe)', () => {
    expect(novedadesDesde('99.0.0')).toHaveLength(0)
  })
})

describe('consistencia del CHANGELOG', () => {
  it('APP_VERSION coincide con la primera entrada del changelog', () => {
    expect(CHANGELOG[0].version).toBe(APP_VERSION)
  })

  it('cada entrada tiene fecha ISO corta, título y 1-6 novedades no vacías', () => {
    for (const e of CHANGELOG) {
      expect(e.version).toMatch(/^\d+\.\d+\.\d+$/)
      expect(e.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(e.titulo.trim().length).toBeGreaterThan(3)
      expect(e.novedades.length).toBeGreaterThanOrEqual(1)
      expect(e.novedades.length).toBeLessThanOrEqual(6)
      for (const n of e.novedades) expect(n.trim().length).toBeGreaterThan(5)
    }
  })

  it('está ordenado de más reciente a más antigua sin duplicados', () => {
    const versions = CHANGELOG.map((e) => e.version)
    expect(new Set(versions).size).toBe(versions.length)
    for (let i = 1; i < CHANGELOG.length; i++) {
      expect(esVersionMayor(CHANGELOG[i - 1].version, CHANGELOG[i].version)).toBe(true)
    }
  })
})
