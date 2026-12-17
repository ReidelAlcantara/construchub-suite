/**
 * Tests FD-3b: comparativa del precio de MANO DE OBRA contra la base
 * PreconsNav (umbral 5×) — regla del propietario (2026-12-17):
 *   · > 5×  → advertencia indicando por cuánto está multiplicado
 *   · ≤ 5×  → correcto, pero notificar igual
 * Escenario: lote oficial de precios con componente «mo» + renglones
 * importados con multiplicadores límite (5,00 exacto), excedidos,
 * sin match y sin desglose de MO.
 */
import { describe, it, expect } from 'vitest'
import {
  compararRenglonMO, compararManoObra, mensajeResumenMO,
  FACTOR_MAXIMO_MANO_OBRA,
} from '@suite/modulo-controlobra'
import type { PrecioOficial } from '@suite/modulo-controlobra'

const oficial = (codigo: string, mo: number | null, precio = 100): PrecioOficial => ({
  codigo,
  descripcion: `Renglon ${codigo}`,
  unidad: 'm3',
  precio,
  mo,
  versionBase: 39,
})

const precios = new Map<string, PrecioOficial>([
  ['011101', oficial('011101', 18.4)],   // MO oficial 18,40
  ['011102', oficial('011102', 19.9)],   // MO oficial 19,90
  ['011103', oficial('011103', 7.7)],    // MO oficial 7,70
  ['011104', oficial('011104', null)],   // existe pero SIN desglose MO
  ['011105', oficial('011105', 0)],      // MO oficial en cero
])

describe('FD-3b · compararRenglonMO (umbral 5× inclusive)', () => {
  it('×5,00 exacto es CORRECTO (no excede) y notifica igual', () => {
    // 92,00 / 18,40 = 5,000 exacto
    const r = compararRenglonMO({ codigo: '011101', descripcion: 'Excavación', precioUnitario: 92 }, precios)
    expect(r.nivel).toBe('correcto')
    expect(r.multiplicador).toBe(5)
    expect(r.multiplicadorTxt).toBe('5,00')
    expect(r.mensaje).toContain('correcta')
  })

  it('×4,99 está dentro del rango', () => {
    const r = compararRenglonMO({ codigo: '011101', descripcion: 'Excavación', precioUnitario: 91.816 }, precios)
    expect(r.nivel).toBe('correcto')
  })

  it('×5,01 EXCEDE: alerta con el multiplicador exacto a 2 decimales', () => {
    // 92,184 / 18,40 = 5,01
    const r = compararRenglonMO({ codigo: '011101', descripcion: 'Excavación', precioUnitario: 92.184 }, precios)
    expect(r.nivel).toBe('alerta')
    expect(r.multiplicadorTxt).toBe('5,01')
    expect(r.mensaje).toContain('EXCEDE 5 veces')
    expect(r.mensaje).toContain('×5,01'.replace('×', '')) // «5,01» presente
  })

  it('×8,15 alerta e informa por cuánto va multiplicado', () => {
    // 162,185 / 19,90 = 8,15
    const r = compararRenglonMO({ codigo: '011102', descripcion: 'Cimientos', precioUnitario: 162.185 }, precios)
    expect(r.nivel).toBe('alerta')
    expect(r.multiplicadorTxt).toBe('8,15')
    expect(r.mensaje).toContain('va multiplicado por 8,15')
  })

  it('código que no está en PreconsNav → sin_match, sin multiplicador', () => {
    const r = compararRenglonMO({ codigo: '999999', descripcion: 'Fuera de catálogo', precioUnitario: 50 }, precios)
    expect(r.nivel).toBe('sin_match')
    expect(r.multiplicador).toBeNull()
    expect(r.mensaje).toContain('no existe en la base PreconsNav')
  })

  it('renglón oficial sin desglose de MO (mo null) → sin_dato_oficial', () => {
    const r = compararRenglonMO({ codigo: '011104', descripcion: 'Sin desglose', precioUnitario: 50 }, precios)
    expect(r.nivel).toBe('sin_dato_oficial')
    expect(r.multiplicador).toBeNull()
  })

  it('MO oficial en cero → sin_dato_oficial (no divide por cero)', () => {
    const r = compararRenglonMO({ codigo: '011105', descripcion: 'MO cero', precioUnitario: 50 }, precios)
    expect(r.nivel).toBe('sin_dato_oficial')
    expect(r.multiplicador).toBeNull()
  })
})

describe('FD-3b · compararManoObra (resumen del documento)', () => {
  const renglones = [
    { codigo: '011101', descripcion: 'Excavación', precioUnitario: 92 },      // 5,00 correcto
    { codigo: '011102', descripcion: 'Cimientos', precioUnitario: 162.185 },  // 8,15 alerta
    { codigo: '011103', descripcion: 'Relleno', precioUnitario: 7.7 },        // 1,00 correcto
    { codigo: '999999', descripcion: 'Fuera', precioUnitario: 50 },           // sin match
  ]

  it('cuenta excedidas, dentro de rango y sin cotejo', () => {
    const res = compararManoObra(renglones, precios, 39)
    expect(res.total).toBe(4)
    expect(res.conComparativa).toBe(3)
    expect(res.excedidas).toBe(1)
    expect(res.dentroDeRango).toBe(2)
    expect(res.sinCotejo).toBe(1)
    expect(res.tieneExcedidas).toBe(true)
    expect(res.versionBaseVigente).toBe(39)
  })

  it('mensajeResumenMO advierte con los peores casos cuando excede', () => {
    const res = compararManoObra(renglones, precios, 39)
    const msg = mensajeResumenMO(res)
    expect(msg).toContain('ADVERTENCIA')
    expect(msg).toContain('1 de 4')
    expect(msg).toContain('011102 ×8,15')
    expect(msg).toContain('base PreconsNav v39')
  })

  it('mensajeResumenMO confirma (notifica igual) cuando todo está en rango', () => {
    const res = compararManoObra([
      { codigo: '011101', descripcion: 'Excavación', precioUnitario: 92 },
      { codigo: '011103', descripcion: 'Relleno', precioUnitario: 7.7 },
    ], precios, 39)
    const msg = mensajeResumenMO(res)
    expect(msg).toContain('✓')
    expect(msg).toContain('2 renglones dentro')
    expect(msg).not.toContain('ADVERTENCIA')
  })

  it('documento sin ningún match → aviso de sin comparativa posible', () => {
    const res = compararManoObra([
      { codigo: '888888', descripcion: 'X', precioUnitario: 1 },
    ], precios, 39)
    expect(res.tieneExcedidas).toBe(false)
    expect(mensajeResumenMO(res)).toContain('Sin comparativa de mano de obra posible')
  })

  it('FACTOR_MAXIMO_MANO_OBRA es 5', () => {
    expect(FACTOR_MAXIMO_MANO_OBRA).toBe(5)
  })
})
