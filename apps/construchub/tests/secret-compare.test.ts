/**
 * Tests de secretosIguales (src/lib/secret-compare.ts, SEC-18):
 * comparación en tiempo constante — igual longitud primero (para no
 * filtrar por timingSafeEqual) y fail-closed con vacíos.
 */
import { describe, it, expect } from 'vitest'
import { secretosIguales } from '@/lib/secret-compare'

describe('secretosIguales (SEC-18)', () => {
  it('secretos iguales → true', () => {
    expect(secretosIguales('cabecera-secreta', 'cabecera-secreta')).toBe(true)
  })

  it('secretos distintos → false', () => {
    expect(secretosIguales('cabecera-secreta', 'cabecera-secretx')).toBe(false)
  })

  it('longitudes distintas → false sin lanzar (timingSafeEqual exige igual largo)', () => {
    expect(secretosIguales('abc', 'abcd')).toBe(false)
    expect(secretosIguales('', 'algo')).toBe(false)
  })

  it('undefined/null en cualquier lado → false (fail-closed)', () => {
    expect(secretosIguales(undefined, 'x')).toBe(false)
    expect(secretosIguales('x', null)).toBe(false)
    expect(secretosIguales(undefined, undefined)).toBe(false)
  })
})
