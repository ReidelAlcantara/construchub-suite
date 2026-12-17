/**
 * Tests v1.4.0: alertas tempranas al límite del techo y exportación.
 * Escenario: partidas con distintos % de ejecución + certificaciones reales.
 */
import { describe, it, expect } from 'vitest'
import {
  calcularSaldos, detectarCercaDeTecho, estadoActividad, resumirAlertas,
  UMBRAL_AL_LIMITE_PCT, resumirObra,
} from '@suite/modulo-controlobra'
import {
  aoaResumen, aoaSaldos, aoaAlertas, aoaCertificaciones, aoaNormativa,
  aoaNoContratadas, nombreArchivo, sanearArchivo, construirWorkbook,
} from '@suite/modulo-controlobra'
import * as XLSX from 'xlsx'
import type {
  Certificacion, LineaCertificacion, Obra, Partida, Suplemento,
} from '@suite/modulo-controlobra'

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

const mkCert = (over: Partial<Certificacion> & Pick<Certificacion, 'numero' | 'montoCUP'>): Certificacion => ({
  id: over.id ?? `c-${over.numero}`,
  obraId: 'obra-1',
  periodo: over.periodo ?? 'Mes 2026',
  fechaRegistro: over.fechaRegistro ?? '2026-12-01T00:00:00Z',
  montoRenglonesCUP: over.montoRenglonesCUP ?? over.montoCUP,
  analisis: over.analisis ?? {
    excesos: [], nActividadesExceso: 0, valorExcesoCUP: 0, valorCertificadoCUP: over.montoCUP,
    valorTotalCUP: over.montoCUP, valorSuministrosCUP: 0, nLineas: 0, nLineasSuministro: 0,
    nNoEncontradas: 0, noEncontradas: [],
  },
  createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', rev: 1, deleted: 0,
  ...over,
})

const obraTest: Obra = {
  id: 'obra-1', nombre: 'Hotel Colony', constructor: 'Mipyme Los Velazquez', numeroContrato: 'CT-2026-014',
  codigoObra: '02603', objetoObra: 'Hotel', ubicacion: 'Cayo Coco', inversionista: 'Inversionista',
  montoContratoCUP: 0, montoSuplementosCUP: 0,
  createdAt: '', updatedAt: '', rev: 1, deleted: 0,
}

/* ------------------------------------------------------------------ */
/* detectarCercaDeTecho / estadoActividad / resumirAlertas              */
/* ------------------------------------------------------------------ */

describe('alertas al límite del techo (v1.4.0)', () => {
  const partidas = [
    mkPartida({ id: 'p1', codigo: '047111', cantidad: 100, precioUnitario: 50, etapa: 'Estructuras', descripcion: 'AL 95% EXACTO' }),   // 95 uds → 95%
    mkPartida({ id: 'p2', codigo: '047222', cantidad: 100, precioUnitario: 50, etapa: 'Estructuras', descripcion: 'AL 89% NO ENTRA' }), // 89 uds → 89% fuera
    mkPartida({ id: 'p3', codigo: '047333', cantidad: 100, precioUnitario: 50, etapa: 'Cubiertas', descripcion: 'EXCEDIDA' }),          // 120 uds → excedida
    mkPartida({ id: 'p4', codigo: '047444', cantidad: 100, precioUnitario: 50, etapa: 'Cubiertas', descripcion: 'AL 100% EXACTO' }),   // 100 uds → 100% al límite
    mkPartida({ id: 'p5', codigo: '047555', cantidad: 100, precioUnitario: 50, etapa: 'Pintura', descripcion: 'SIN EJECUTAR' }),        // 0 uds → fuera
  ]
  const lineas = [
    mkLinea({ partidaId: 'p1', codigo: '047111', cantidad: 95, precioUnitario: 50, importe: 4750 }),
    mkLinea({ partidaId: 'p2', codigo: '047222', cantidad: 89, precioUnitario: 50, importe: 4450 }),
    mkLinea({ partidaId: 'p3', codigo: '047333', cantidad: 120, precioUnitario: 50, importe: 6000 }),
    mkLinea({ partidaId: 'p4', codigo: '047444', cantidad: 100, precioUnitario: 50, importe: 5000 }),
  ]
  const saldos = calcularSaldos(partidas, lineas)

  it('detecta solo las actividades ≥90% sin exceder (ordenadas por % desc)', () => {
    const alLimite = detectarCercaDeTecho(saldos)
    expect(alLimite.map((s) => s.codigo)).toEqual(['047444', '047111'])
    // 100% primero, 95% después; 89% y 0% fuera; la excedida aparte
  })

  it('no mete a las excedidas en la lista de al límite (van en rojo aparte)', () => {
    const alLimite = detectarCercaDeTecho(saldos)
    expect(alLimite.some((s) => s.excedida)).toBe(false)
  })

  it('estadoActividad clasifica en tres estados', () => {
    const est = new Map(saldos.map((s) => [s.codigo, estadoActividad(s)]))
    expect(est.get('047333')).toBe('Excedida')
    expect(est.get('047444')).toBe('Al límite')
    expect(est.get('047111')).toBe('Al límite')
    expect(est.get('047222')).toBe('Saldo')
    expect(est.get('047555')).toBe('Saldo')
  })

  it('resumirAlertas agrupa y suma el pendiente de las al límite', () => {
    const a = resumirAlertas(saldos)
    expect(a.excedidas.map((s) => s.codigo)).toEqual(['047333'])
    expect(a.alLimite).toHaveLength(2)
    // pendiente: p1 (100−95)×50 + p4 (100−100)×50 = 250 + 0
    expect(a.pendienteAlLimiteCUP).toBeCloseTo(250, 6)
  })

  it('la actividad al 89% NO entra al límite (umbral 90)', () => {
    const a = resumirAlertas(saldos)
    expect(a.alLimite.some((s) => s.codigo === '047222')).toBe(false)
  })

  it('una partida al 90% exacto entra al límite', () => {
    const p = [mkPartida({ id: 'px', codigo: '047999', cantidad: 10, precioUnitario: 100 })]
    const l = [mkLinea({ partidaId: 'px', codigo: '047999', cantidad: 9, precioUnitario: 100, importe: 900 })]
    const s = calcularSaldos(p, l)
    expect(estadoActividad(s[0])).toBe('Al límite')
    expect(UMBRAL_AL_LIMITE_PCT).toBe(90)
  })
})

/* ------------------------------------------------------------------ */
/* Exportación: hojas del workbook                                     */
/* ------------------------------------------------------------------ */

describe('exportación de la hoja de resumen (v1.4.0)', () => {
  const partidas = [
    mkPartida({ id: 'p1', codigo: '047111', cantidad: 100, precioUnitario: 50, etapa: 'Estructuras', descripcion: 'Columnas' }),
    mkPartida({ id: 'p2', codigo: '047222', cantidad: 100, precioUnitario: 50, etapa: 'Cubiertas', descripcion: 'Tejas' }),
    mkPartida({ id: 'p3', codigo: '047333', cantidad: 100, precioUnitario: 6, descripcion: 'Hormigón' }),
  ]
  const lineas = [
    mkLinea({ partidaId: 'p1', codigo: '047111', cantidad: 95, precioUnitario: 50, importe: 4750 }),
    mkLinea({ partidaId: 'p2', codigo: '047222', cantidad: 120, precioUnitario: 50, importe: 6000 }), // excedida
    mkLinea({ partidaId: 'p3', codigo: '047333', cantidad: 90, precioUnitario: 6, importe: 540 }),    // al límite
  ]
  const saldos = calcularSaldos(partidas, lineas)
  const certs = [
    mkCert({ numero: 1, montoCUP: 4750, periodo: 'Octubre 2026', montoRenglonesCUP: 4750 }),
    mkCert({ numero: 2, montoCUP: 6000, periodo: 'Noviembre 2026', montoRenglonesCUP: 6000 }),
    mkCert({ numero: 3, montoCUP: 540, periodo: 'Diciembre 2026', montoRenglonesCUP: 540 }),
  ]
  const supl: Suplemento[] = []
  const r = resumirObra(obraTest, partidas, supl, certs, lineas)

  it('aoaSaldos incluye cabecera + una fila por actividad + TOTAL con %', () => {
    const aoa = aoaSaldos(saldos)
    expect(aoa[0][0]).toBe('Código')
    expect(aoa).toHaveLength(1 + 3 + 1) // cabecera + 3 filas + total
    const total = aoa[aoa.length - 1]
    expect(total[0]).toBe('TOTAL')
    expect(total[7]).toBeCloseTo((4750 + 6000 + 540) / (5000 + 5000 + 600) * 100, 1)
  })

  it('aoaAlertas separa excedidas de al límite', () => {
    const a = resumirAlertas(saldos)
    const aoa = aoaAlertas(a)
    const flat = aoa.flat().join(' | ')
    expect(flat).toContain('047222')   // excedida
    expect(flat).toContain('047333')   // al límite
    expect(flat).toContain('047111')   // al límite (95%)
    expect(flat).toContain('EXCEDIDA')
    expect(flat).toContain('AL LÍMITE')
  })

  it('aoaCertificaciones suma el total de las certificaciones', () => {
    const aoa = aoaCertificaciones(certs)
    const total = aoa[aoa.length - 1]
    expect(total[0]).toBe('TOTAL')
    expect(total[3]).toBeCloseTo(4750 + 6000 + 540, 6)
  })

  it('aoaNoContratadas devuelve null sin líneas sin contrato (hoja omitida)', () => {
    expect(aoaNoContratadas(certs, lineas)).toBeNull()
  })

  it('aoaNoContratadas consolida por código con certs donde aparece y TOTAL', () => {
    // 999999 sin contrato en certs 1 y 2; 888888 solo en la 2
    const conSin = [
      ...lineas,
      mkLinea({ certificacionId: 'c-1', partidaId: null, codigo: '999999', cantidad: 5, precioUnitario: 100, importe: 500, descripcion: 'Fuera de contrato' }),
      mkLinea({ certificacionId: 'c-2', partidaId: null, codigo: '999999', cantidad: 3, precioUnitario: 100, importe: 300, descripcion: 'Fuera de contrato' }),
      mkLinea({ certificacionId: 'c-2', partidaId: null, codigo: '888888', cantidad: 1, precioUnitario: 2000, importe: 2000, descripcion: 'Otra sin contrato' }),
    ]
    const aoa = aoaNoContratadas(certs, conSin)
    expect(aoa).not.toBeNull()
    expect(aoa!).toHaveLength(4)
    expect(aoa![1][0]).toBe('888888')
    expect(aoa![2][0]).toBe('999999')
    expect(aoa![2][3]).toBeCloseTo(8, 6)      // cantidad total
    expect(aoa![2][5]).toBeCloseTo(800, 6)     // importe total
    expect(aoa![2][6]).toBe('1, 2')            // certs donde aparece
    const total = aoa![3]
    expect(total[0]).toBe('TOTAL')
    expect(total[5]).toBeCloseTo(2800, 6)
  })

  it('aoaResumen incluye datos de la obra y cifras clave', () => {
    const alertas = resumirAlertas(saldos)
    const aoa = aoaResumen(obraTest, r, alertas)
    const flat = aoa.flat().join(' | ')
    expect(flat).toContain('Hotel Colony')
    expect(flat).toContain('Mipyme Los Velazquez')
    expect(flat).toContain('CT-2026-014')
    expect(flat).toContain('02603')
    // cifras: presupuesto 10600, certificado 11290, exceso 1000
    expect(flat).toContain('Actividades excedidas')
  })

  it('aoaNormativa devuelve null sin conceptos y filas con conceptos', () => {
    expect(aoaNormativa([], undefined, 0)).toBeNull()
    const conceptos = [
      { id: 'n1', obraId: 'obra-1', origenDocumento: 'contrato' as const, numero: '17', descripcion: 'Precio del Servicio', importeCUP: 1000, createdAt: '', updatedAt: '', rev: 1, deleted: 0 as const },
      { id: 'n2', obraId: 'obra-1', origenDocumento: 'contrato' as const, numero: '1', descripcion: 'Materiales', importeCUP: 3000, createdAt: '', updatedAt: '', rev: 1, deleted: 0 as const },
    ]
    const aoa = aoaNormativa(conceptos, undefined, 11290)
    const flat = aoa!.flat().join(' | ')
    expect(flat).toContain('TOTAL DE LA TABLA RESUMEN')
    expect(flat).toContain('CONTROL DEL PRECIO DEL SERVICIO')
  })

  it('nombreArchivo sanea y construye el nombre del informe', () => {
    expect(sanearArchivo('Obra: "Isla"/2026')).toBe('Obra Isla 2026')
    const n = nombreArchivo(obraTest, '2026-12-08')
    expect(n).toBe('Hoja de resumen - Hotel Colony - 2026-12-08.xlsx')
  })

  it('construirWorkbook genera las 5 hojas esperadas', () => {
    const wb = construirWorkbook(obraTest, r, saldos, certs, [], undefined)
    expect(wb.SheetNames).toEqual(['Resumen', 'Saldos', 'Alertas', 'Certificaciones'])
    // Sin conceptos → sin hoja Normativa
    const conceptos = [
      { id: 'n1', obraId: 'obra-1', origenDocumento: 'contrato' as const, numero: '17', descripcion: 'Precio del Servicio', importeCUP: 1000, createdAt: '', updatedAt: '', rev: 1, deleted: 0 as const },
    ]
    const wb2 = construirWorkbook(obraTest, r, saldos, certs, conceptos, {
      concepto: '17', descripcion: 'Precio del Servicio', valorNormativaCUP: 1000,
      valorAcumuladoCUP: 11290, diferenciaCUP: 10290, pasado: true,
    })
    expect(wb2.SheetNames).toEqual(['Resumen', 'Saldos', 'Alertas', 'Certificaciones', 'Normativa'])
    // La hoja Saldos debe ser legible (números reales en celdas)
    const ws = wb2.Sheets['Saldos']
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { header: 1 })
    expect(rows.length).toBeGreaterThan(0)
    expect(String(rows[0][0])).toBe('Código')
  })

  it('las cifras del workbook cuadran con el resumen del motor', () => {
    // certificado acumulado = 4750+6000+540 = 11290
    expect(r.certificadoAcumuladoCUP).toBeCloseTo(11290, 6)
    // presupuesto total = 5000+5000+600 = 10600
    expect(r.presupuestoTotalCUP).toBeCloseTo(10600, 6)
    // valor del exceso de la excedida = 6000 − 5000
    const a = resumirAlertas(saldos)
    expect(a.excedidas[0].importeCertificado - a.excedidas[0].importeContratado).toBeCloseTo(1000, 6)
  })
})
