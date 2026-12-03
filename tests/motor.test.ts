/**
 * Tests del motor de dominio: descuentos automáticos, saldos y excesos.
 * Escenario simulado basado en la estructura real del contrato Hotel Colony.
 */
import { describe, it, expect } from 'vitest'
import { calcularSaldos, analizarCertificacion, resumirObra, keyPartida, agruparPartidas } from '@/domain/motor'
import type { Partida, LineaCertificacion, Obra, Suplemento, Certificacion } from '@/shared/types'

const mkPartida = (over: Partial<Partida> & Pick<Partida, 'codigo' | 'cantidad' | 'precioUnitario'>): Partida => ({
  id: over.id ?? `p-${over.codigo}-${Math.random().toString(36).slice(2, 8)}`,
  obraId: 'obra-1',
  descripcion: over.descripcion ?? 'Actividad de prueba',
  um: over.um ?? 'm2',
  importe: over.cantidad * over.precioUnitario,
  origen: over.origen ?? { tipo: 'contrato' },
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', rev: 1, deleted: 0,
  ...over,
})

const mkLinea = (over: Partial<LineaCertificacion> & Pick<LineaCertificacion, 'codigo' | 'cantidad'>): LineaCertificacion => ({
  id: `l-${Math.random().toString(36).slice(2, 8)}`,
  certificacionId: over.certificacionId ?? 'cert-1',
  obraId: 'obra-1',
  partidaId: over.partidaId ?? null,
  descripcion: over.descripcion ?? 'x',
  um: 'm2',
  precioUnitario: over.precioUnitario ?? 0,
  importe: over.importe ?? over.cantidad * (over.precioUnitario ?? 0),
  createdAt: '2026-02-01T00:00:00Z',
  ...over,
})

describe('agrupación de partidas', () => {
  it('suma volúmenes cuando el mismo código+etapa aparece en contrato y suplemento', () => {
    const partidas = [
      mkPartida({ codigo: '047111', cantidad: 100, precioUnitario: 50, etapa: 'Estructuras' }),
      mkPartida({ codigo: '047111', cantidad: 60, precioUnitario: 50, etapa: 'Estructuras', origen: { tipo: 'suplemento', suplementoId: 's1', numeroSuplemento: 1 } }),
    ]
    const grupos = agruparPartidas(partidas)
    expect(grupos.size).toBe(1)
    const g = [...grupos.values()][0]
    expect(g.contratado).toBe(160)
    expect(g.orígenes).toHaveLength(2)
  })

  it('el mismo código en etapas distintas se SUMA (techo por código RC de toda la obra)', () => {
    // Regla de dominio: el constructor certifica por código de actividad;
    // el techo es todo lo contratado+suplementado para ese código en la obra.
    const partidas = [
      mkPartida({ codigo: '047111', cantidad: 100, precioUnitario: 50, etapa: 'Estructuras' }),
      mkPartida({ codigo: '047111', cantidad: 30, precioUnitario: 50, etapa: 'Pinturas' }),
    ]
    const grupos = agruparPartidas(partidas)
    expect(grupos.size).toBe(1)
    expect([...grupos.values()][0].contratado).toBe(130)
  })
})

describe('cálculo de saldos', () => {
  it('descuenta certificaciones acumuladas del contratado', () => {
    const p1 = mkPartida({ id: 'pa', codigo: '060313', cantidad: 50, precioUnitario: 221.72, etapa: 'Trabajos preliminares' })
    const lineas = [mkLinea({ partidaId: 'pa', codigo: '060313', cantidad: 20, precioUnitario: 221.72, importe: 4434.4, etapa: 'Trabajos preliminares' })]
    const saldos = calcularSaldos([p1], lineas)
    expect(saldos).toHaveLength(1)
    expect(saldos[0].contratado).toBe(50)
    expect(saldos[0].certificadoAcumulado).toBe(20)
    expect(saldos[0].saldoCantidad).toBe(30)
    expect(saldos[0].excedida).toBe(false)
    expect(saldos[0].pctEjecutado).toBeCloseTo(40, 5)
  })

  it('marca excedida cuando el acumulado supera el techo contrato+suplemento', () => {
    const p1 = mkPartida({ id: 'pa', codigo: '087331', cantidad: 100, precioUnitario: 6.78, etapa: 'Estructuras' })
    const p2 = mkPartida({ id: 'pb', codigo: '087331', cantidad: 50, precioUnitario: 6.78, etapa: 'Estructuras', origen: { tipo: 'suplemento', suplementoId: 's1', numeroSuplemento: 1 } })
    const lineas = [mkLinea({ partidaId: 'pa', codigo: '087331', cantidad: 151, precioUnitario: 6.78, importe: 1024.78, etapa: 'Estructuras' })]
    const saldos = calcularSaldos([p1, p2], lineas)
    expect(saldos[0].contratado).toBe(150)
    expect(saldos[0].certificadoAcumulado).toBe(151)
    expect(saldos[0].saldoCantidad).toBe(-1)
    expect(saldos[0].excedida).toBe(true)
  })
})

describe('análisis de excesos de una certificación (PRECONS: cantidades acumuladas)', () => {
  const partidas = [
    mkPartida({ id: 'pa', codigo: '047111', cantidad: 998.28, precioUnitario: 31.475, etapa: 'Estructuras', descripcion: 'VERTICAL HACIA ABAJO' }),
    mkPartida({ id: 'pb', codigo: '063126', cantidad: 921.46, precioUnitario: 81.71, etapa: 'Estructuras', descripcion: 'DE PLATAFORMA HASTA 4 M' }),
  ]

  it('certificación dentro de límites: sin excesos', () => {
    const previas: LineaCertificacion[] = []
    const nuevas = [mkLinea({ partidaId: 'pa', codigo: '047111', cantidad: 500, precioUnitario: 31.475, importe: 15737.5, etapa: 'Estructuras' })]
    const a = analizarCertificacion(partidas, previas, nuevas)
    expect(a.nActividadesExceso).toBe(0)
    expect(a.valorExcesoCUP).toBe(0)
    expect(a.valorCertificadoCUP).toBeCloseTo(15737.5, 1)
  })

  it('certificación que excede el techo: reporta actividad y valor', () => {
    // Certificación 1: certifica 600 (dentro de 998.28)
    const cert1 = [mkLinea({ partidaId: 'pa', codigo: '047111', cantidad: 600, precioUnitario: 31.475, importe: 18885, etapa: 'Estructuras' })]
    // Certificación 2: acumulado 1100 → exceso de 101.72 × 31.475
    const cert2 = [mkLinea({ partidaId: 'pa', codigo: '047111', cantidad: 1100, precioUnitario: 31.475, importe: 34622.5, etapa: 'Estructuras' })]
    const a = analizarCertificacion(partidas, cert1, cert2)
    expect(a.nActividadesExceso).toBe(1)
    expect(a.excesos[0].codigo).toBe('047111')
    expect(a.excesos[0].certificadoAcumulado).toBe(1700) // 600 previa + 1100 = ojo: PRECONS acumulado
    // 600 (previa) + 1100 (nueva) = 1700 > 998.28 → exceso 701.72
    expect(a.excesos[0].excesoCantidad).toBeCloseTo(701.72, 2)
    expect(a.excesos[0].valorExcesoCUP).toBeCloseTo(701.72 * 31.475, 1)
  })

  it('actividad certificada que NO existe en presupuesto → no encontrada + exceso en valor', () => {
    const nuevas = [mkLinea({ partidaId: null, codigo: '999999', cantidad: 10, precioUnitario: 100, importe: 1000, etapa: 'Cerrajería' })]
    const a = analizarCertificacion(partidas, [], nuevas)
    expect(a.nNoEncontradas).toBe(1)
    expect(a.nActividadesExceso).toBe(1)
    expect(a.valorExcesoCUP).toBe(1000)
    expect(a.noEncontradas[0].codigo).toBe('999999')
  })
})

describe('resumen de obra', () => {
  it('integra presupuesto, certificaciones y excesos', () => {
    const obra: Obra = {
      id: 'obra-1', nombre: 'Hotel Colony', constructor: 'Mipyme Los Velazquez', numeroContrato: 'CT-2026-014',
      montoContratoCUP: 0, montoSuplementosCUP: 0, createdAt: '', updatedAt: '', rev: 1, deleted: 0,
    }
    const partidas = [
      mkPartida({ id: 'pa', codigo: '047111', cantidad: 100, precioUnitario: 50, etapa: 'Estructuras' }),
      mkPartida({ id: 'pb', codigo: '047111', cantidad: 40, precioUnitario: 50, etapa: 'Estructuras', origen: { tipo: 'suplemento', suplementoId: 's1', numeroSuplemento: 1 } }),
    ]
    const suplementos: Suplemento[] = [{ id: 's1', obraId: 'obra-1', numero: 1, descripcion: 'Fosa', montoCUP: 2000, nListados: 1, createdAt: '', updatedAt: '', rev: 1, deleted: 0 }]
    const lineas = [mkLinea({ partidaId: 'pa', codigo: '047111', cantidad: 90, precioUnitario: 50, importe: 4500, etapa: 'Estructuras' })]
    const certs: Certificacion[] = [{
      id: 'c1', obraId: 'obra-1', numero: 1, periodo: 'Noviembre 2026', fechaRegistro: '2026-11-30T00:00:00Z',
      montoCUP: 4500, analisis: { excesos: [], nActividadesExceso: 0, valorExcesoCUP: 0, valorCertificadoCUP: 4500, nLineas: 1, nNoEncontradas: 0, noEncontradas: [] },
      createdAt: '', updatedAt: '', rev: 1, deleted: 0,
    }]
    const r = resumirObra(obra, partidas, suplementos, certs, lineas)
    expect(r.presupuestoContratoCUP).toBe(5000)
    expect(r.presupuestoSuplementosCUP).toBe(2000)
    expect(r.presupuestoTotalCUP).toBe(7000)
    expect(r.certificadoAcumuladoCUP).toBe(4500)
    expect(r.saldoPorCertificarCUP).toBe(2500)
    expect(r.pctEjecutado).toBeCloseTo(64.2857, 3)
    expect(r.nPartidasExcedidas).toBe(0)
  })
})
