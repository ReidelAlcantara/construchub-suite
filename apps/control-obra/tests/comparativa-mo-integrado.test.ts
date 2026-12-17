// ===================================================================
// Ensayo integrado FD-3b: endpoint shell → comparativa → mensajes
// Simula la respuesta REAL de /obra/api/precons/precios (ahora con
// «mo») y ejercita el dominio compararManoObra + mensajeResumenMO
// sobre un presupuesto del Excel de contratación típico.
// Corre con vitest dentro de apps/control-obra (mismos imports que
// producción). Uso: pnpm vitest run tests/comparativa-mo.test.ts
// ya lo cubre; este archivo es el ensayo de humo integrado.
// ===================================================================
import { describe, it, expect } from 'vitest'
import { compararManoObra, mensajeResumenMO } from '@suite/modulo-controlobra'
import type { PrecioOficial } from '@suite/modulo-controlobra'

// Respuesta real del endpoint del shell (sample de la base precons
// v39, forma del contrato extendido con «mo»)
const respuestaShell: { precios: PrecioOficial[]; versionBaseVigente: number | null } = {
  versionBaseVigente: 39,
  precios: [
    { codigo: '011101', descripcion: 'Excavación en terreno común para zanjas de mampostería', unidad: 'm3', precio: 41.2, mo: 18.4, versionBase: 39 },
    { codigo: '011102', descripcion: 'Excavación en terreno común para cimientos de hormigón', unidad: 'm3', precio: 45.75, mo: 19.9, versionBase: 39 },
    { codigo: '011103', descripcion: 'Relleno y compactación de zanjas', unidad: 'm3', precio: 18.3, mo: 7.7, versionBase: 39 },
  ],
}

// Renglones como salen del parser del Excel importado (FilaRenglon)
const renglonesImportados = [
  { codigo: '011101', descripcion: 'Excavación en terreno común para zanjas de mampostería', precioUnitario: 41.2 },
  { codigo: '011102', descripcion: 'Excavación en terreno común para cimientos de hormigón', precioUnitario: 162.185 },
  { codigo: '011103', descripcion: 'Relleno y compactación de zanjas', precioUnitario: 18.3 },
  { codigo: '047111', descripcion: 'Foso séptico prefabricado', precioUnitario: 35 },
]

describe('FD-3b · ensayo integrado endpoint → comparativa', () => {
  it('el flujo completo advierte el renglón excedido con su multiplicador', () => {
    const precios = new Map(respuestaShell.precios.map((p) => [p.codigo, p]))
    const res = compararManoObra(renglonesImportados, precios, respuestaShell.versionBaseVigente)

    // 011102: 162,185 / 19,90 = 8,15× → excede
    const alerta = res.renglones.find((r) => r.codigo === '011102')
    expect(alerta?.nivel).toBe('alerta')
    expect(alerta?.multiplicadorTxt).toBe('8,15')
    expect(alerta?.mensaje).toBe(
      'El precio de mano de obra (162.19 CUP) EXCEDE 5 veces el oficial de PreconsNav (19.90 CUP): va multiplicado por 8,15.',
    )

    // Resumen para el inversionista
    const msg = mensajeResumenMO(res)
    expect(msg).toBe(
      '⚠ ADVERTENCIA de mano de obra: 1 de 4 renglones exceden 5 veces el precio oficial de PreconsNav (base PreconsNav v39). Peores casos: 011102 ×8,15.',
    )
    expect(res.excedidas).toBe(1)
    expect(res.dentroDeRango).toBe(2)
    expect(res.sinCotejo).toBe(1) // 047111 no está en la base
  })

  it('escenario todo correcto: notifica igual (regla del dueño)', () => {
    const precios = new Map(respuestaShell.precios.map((p) => [p.codigo, p]))
    const res = compararManoObra(renglonesImportados.slice(0, 3).map((r) =>
      r.codigo === '011102' ? { ...r, precioUnitario: 45.75 } : r,
    ), precios, 39)
    expect(res.tieneExcedidas).toBe(false)
    const msg = mensajeResumenMO(res)
    expect(msg).toContain('✓')
    expect(msg).toContain('3 renglones dentro del límite de 5 veces el precio oficial')
  })
})
