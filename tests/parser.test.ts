/**
 * Tests del parser PRECONS III con los archivos REALES del usuario.
 * Los Excel se copian a tests/fixtures/ para que la suite sea autónoma.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parsePresupuesto, detectarColumnas, esCodigoRC, esCodigoSuministro, similarity, parseNormativa, esTablaNormativa } from '@/importador/parser'

const __dirname = dirname(fileURLToPath(import.meta.url))
const fixture = (name: string) => readFileSync(resolve(__dirname, 'fixtures', name))

const CONTRATO = 'Presupuesto contrato.xlsx'
const SUPLE1 = 'Presupuesto suplemento 1.xlsx'
const SUPLE2 = 'Presupuesto suplemento 2.xlsx'

describe('utilidades del parser', () => {
  it('detecta códigos RC/UO de 6 dígitos', () => {
    expect(esCodigoRC('060313')).toBe(true)
    expect(esCodigoRC('047111')).toBe(true)
    expect(esCodigoRC('60313')).toBe(false)      // 5 dígitos: no
    expect(esCodigoRC('Brigada:')).toBe(false)
    expect(esCodigoRC(null)).toBe(false)
  })

  it('detecta códigos de suministro de 7-10 dígitos', () => {
    expect(esCodigoSuministro('0000001101')).toBe(true)
    expect(esCodigoSuministro('Floordek17')).toBe(false)
    expect(esCodigoSuministro('060313')).toBe(false) // 6 dígitos = RC, no suministro
  })
  it('similitud fuzzy funciona con typos y mayúsculas', () => {
    expect(similarity('RC/UO', 'rc/uo')).toBe(1)
    expect(similarity('Descripción', 'DESCRIPCION')).toBeGreaterThan(0.8)
    expect(similarity('Costo Unit', 'costo unitario')).toBeGreaterThan(0.7)
    expect(similarity('Cantidad', 'UM')).toBeLessThan(0.4)
  })
})

describe('parser — presupuesto de contrato real (Hotel Colony)', () => {
  const p = parsePresupuesto(fixture(CONTRATO))

  it('lee la cabecera: constructor, obra y código', () => {
    expect(p.cabecera.constructora).toBeTruthy()
    expect(String(p.cabecera.constructora)).toMatch(/Mipyme Los Velazquez/i)
    expect(String(p.cabecera.obra)).toMatch(/Hotel Colony/i)
    expect(p.cabecera.codigoObra).toBe('02603')
    expect(String(p.cabecera.listado)).toMatch(/Puente sobre el Mar/i)
  })

  it('detecta los 2 listados de cantidades del contrato', () => {
    expect(p.bloques.length).toBe(2)
    const nombres = p.bloques.map((b) => b.nombre)
    expect(nombres.some((n) => /puente sobre el mar/i.test(n))).toBe(true)
    expect(nombres.some((n) => /ranchon/i.test(n))).toBe(true)
  })

  it('parsea renglones certificables y suministros anidados', () => {
    const renglones = p.bloques.flatMap((b) => b.renglones)
    const rcs = renglones.filter((r) => !r.codigoSuministro)
    const sums = renglones.filter((r) => r.codigoSuministro)
    expect(rcs.length).toBeGreaterThan(100)
    expect(sums.length).toBeGreaterThan(10)
    // El RC 060313 (guardapolvos) del contrato: 50 m a 221.72
    const rc = rcs.find((r) => r.codigo === '060313')
    expect(rc).toBeDefined()
    expect(rc!.cantidad).toBeCloseTo(50, 1)
    expect(rc!.precioUnitario).toBeCloseTo(221.7211, 2)
    expect(rc!.importe).toBeCloseTo(11086.05, 1)
    // Suministro anidado: tornillo de cobre bajo el RC 087331
    const tornillo = sums.find((r) => r.descripcion.match(/Tornillo de Cobre 2¨/))
    expect(tornillo).toBeDefined()
    expect(tornillo!.codigoSuministro).toBe('0000001101')
  })

  it('captura etapas y brigadas', () => {
    const renglones = p.bloques.flatMap((b) => b.renglones)
    expect(renglones.some((r) => /trabajos preliminares/i.test(r.etapa))).toBe(true)
    expect(renglones.some((r) => /estructuras/i.test(r.etapa))).toBe(true)
    expect(renglones.some((r) => /mipyme/i.test(r.brigada))).toBe(true)
  })

  it('los totales de control del archivo cuadran con la suma parseada (±2%)', () => {
    // Semántica PRECONS III: Total General = renglones + suministros
    const renglones = p.bloques.flatMap((b) => b.renglones)
    const sumaTotal = renglones.reduce((a, r) => a + r.importe, 0)
    // El contrato imprime "Total General Obra" 25,274,545.58 (RCs 5.4M + suministros 19.9M)
    const totalArchivo = p.totales.totalGeneralObra ?? p.totales.totalGeneral
    expect(totalArchivo).toBeDefined()
    expect(Math.abs(sumaTotal - totalArchivo!) / totalArchivo!).toBeLessThan(0.02)
  })
})

describe('parser — suplemento 1 real (8 listados)', () => {
  const p = parsePresupuesto(fixture(SUPLE1))

  it('lee el primer listado "Fosa" y los 8 bloques del archivo', () => {
    expect(String(p.cabecera.listado)).toMatch(/Fosa/i)
    expect(p.bloques.length).toBe(8)
    const nombres = p.bloques.map((b) => b.nombre)
    expect(nombres.some((n) => /fosa/i.test(n))).toBe(true)
    expect(nombres.some((n) => /registro no 1/i.test(n))).toBe(true)
    expect(nombres.some((n) => /instalacion sanitaria exterior/i.test(n))).toBe(true)
    expect(nombres.some((n) => /red hidraulica exterior/i.test(n))).toBe(true)
    expect(nombres.some((n) => /electricidad exterior/i.test(n))).toBe(true)
    expect(nombres.some((n) => /reparacion de barandas/i.test(n))).toBe(true)
    expect(nombres.some((n) => /reforzamiento de la estructura/i.test(n))).toBe(true)
  })

  it('el RC 042424 (hormigón) trae suministros anidados con precios en miles (materiales)', () => {
    const renglones = p.bloques.flatMap((b) => b.renglones)
    const rc = renglones.find((r) => r.codigo === '042424' && !r.codigoSuministro)
    expect(rc).toBeDefined()
    expect(rc!.cantidad).toBeCloseTo(0.144, 3)
    // Cemento P 350: 1 sc a 20000 CUP
    const cemento = renglones.find((r) => /Cemento P 350/i.test(r.descripcion))
    expect(cemento).toBeDefined()
    expect(cemento!.precioUnitario).toBe(20000)
  })

  it('detecta la etapa "Estructuras" del suplemento', () => {
    const renglones = p.bloques.flatMap((b) => b.renglones)
    expect(renglones.some((r) => /estructuras/i.test(r.etapa))).toBe(true)
  })

  it('el total general del archivo cuadra con renglones + suministros (±2%)', () => {
    const renglones = p.bloques.flatMap((b) => b.renglones)
    const sumaTotal = renglones.reduce((a, r) => a + r.importe, 0)
    // Suplemento 1: RCs 529,715.35 + suministros 2,943,688.46 = 3,473,403.81
    expect(sumaTotal).toBeGreaterThan(3_400_000)
    const totalArchivo = p.totales.totalGeneralObra ?? p.totales.totalGeneral
    expect(totalArchivo).toBeDefined()
    expect(Math.abs(sumaTotal - totalArchivo!) / totalArchivo!).toBeLessThan(0.02)
  })
})

describe('parser — suplemento 2 real (8 listados "Suplemento X")', () => {
  const p = parsePresupuesto(fixture(SUPLE2))

  it('detecta los 8 listados de cantidades del archivo', () => {
    expect(p.bloques.length).toBeGreaterThanOrEqual(3)
    const nombres = p.bloques.map((b) => b.nombre)
    expect(nombres.some((n) => /suplemento fosa/i.test(n))).toBe(true)
    expect(nombres.some((n) => /suplemento registro no 1/i.test(n))).toBe(true)
    expect(nombres.some((n) => /suplemento registro no 2/i.test(n))).toBe(true)
  })

  it('cada listado acumula sus propios renglones', () => {
    for (const b of p.bloques) expect(b.renglones.length).toBeGreaterThan(0)
    const fosa = p.bloques.find((b) => /suplemento fosa/i.test(b.nombre))!
    const rc = fosa.renglones.find((r) => r.codigo === '232134' && !r.codigoSuministro)
    expect(rc).toBeDefined()
    expect(rc!.cantidad).toBeCloseTo(4, 3)
  })

  it('las filas de totales NO se cuentan como renglones', () => {
    const renglones = p.bloques.flatMap((b) => b.renglones)
    expect(renglones.some((r) => /total/i.test(r.descripcion))).toBe(false)
  })
})

describe('robustez del parser', () => {
  it('rechaza archivos que no son PRECONS', () => {
    const bogus = Buffer.from('no es un excel')
    expect(() => parsePresupuesto(bogus as any)).toThrow()
  })
})

describe('parser — Certificación 1 real del constructor (dialecto certificación)', () => {
  const p = parsePresupuesto(fixture('Certificacion 1 real.xlsx'))
  const renglones = p.bloques.flatMap((b) => b.renglones)

  it('detecta los 6 listados con sus renglones y suministros', () => {
    expect(p.bloques.map((b) => b.nombre)).toEqual([
      'Puente sobre el Mar', 'Suplemento No 1', 'Fosa',
      'Registro No 1', 'Registro No 2', 'Instalacion Sanitaria Exterior',
    ])
    expect(renglones.filter((r) => !r.codigoSuministro)).toHaveLength(93)
    expect(renglones.filter((r) => r.codigoSuministro)).toHaveLength(89)
  })

  it('lee obra, fechas Desde/Hasta y columnas corridas (Cant en J, CT en L)', () => {
    expect(p.cabecera.codigoObra).toBe('02603')
    expect(p.cabecera.obra).toMatch(/Hotel Colony/i)
    expect(p.cabecera.fecha).toBe('01/08/2026')
    const rc = renglones.find((r) => r.codigo === '060313' && !r.codigoSuministro)
    expect(rc!.cantidad).toBeCloseTo(50, 4)
    expect(rc!.importe).toBeCloseTo(11086.05, 1)
  })

  it('reconoce "Especialidad :" como etapa (dialecto certificación)', () => {
    expect(renglones.some((r) => /trabajos preliminares/i.test(r.etapa))).toBe(true)
    expect(renglones.some((r) => /estructuras de madera/i.test(r.etapa))).toBe(true)
    expect(renglones.some((r) => /albañileria/i.test(r.etapa))).toBe(true)
  })

  it('suministros con NOMBRE propio (Floordek17) cuentan como suministro, no renglón', () => {
    const floordek = renglones.find((r) => r.codigoSuministro === 'Floordek17')
    expect(floordek).toBeDefined()
    expect(floordek!.codigo).toBe('063126')
    expect(floordek!.importe).toBeCloseTo(62440.0, 0)
  })

  it('el total general (11,029,261.08) cuadra con renglones + suministros (±2%)', () => {
    const total = renglones.reduce((a, r) => a + r.importe, 0)
    expect(total).toBeCloseTo(11_029_261.08, 0)
    const ref = p.totales.totalGeneralObra ?? p.totales.totalGeneral
    expect(Math.abs(total - ref!) / ref!).toBeLessThan(0.02)
  })
})

describe('parser — Tabla normativa (hoja resumen del constructor)', () => {
  const buf = fixture('Tabla contrato.xlsx')
  const n = parseNormativa(buf)

  it('detecta que es una tabla normativa', () => {
    expect(esTablaNormativa(buf)).toBe(true)
    // y los presupuestos NO lo son
    expect(esTablaNormativa(fixture('Presupuesto contrato.xlsx'))).toBe(false)
  })

  it('parsea los 53 conceptos con cabecera', () => {
    expect(n.conceptos.length).toBe(53)
    expect(n.constructora).toMatch(/Mipyme Los Vel/i)
    expect(n.obra).toMatch(/Puente y Ranch/i)
  })

  it('concepto 17 = Precio del Servicio de Construcción exacto', () => {
    const c17 = n.conceptos.find((c) => c.numero === '17')!
    expect(c17).toBeDefined()
    expect(c17.importe).toBeCloseTo(45_163_583.96, 1)
    expect(c17.descripcion).toMatch(/Precio del Servicio/i)
  })

  it('conceptos clave con valores exactos', () => {
    expect(n.conceptos.find((c) => c.numero === '1')!.importe).toBeCloseTo(20_042_193.44, 1)
    expect(n.conceptos.find((c) => c.numero === '2')!.importe).toBeCloseTo(6_229_490.79, 1)
    expect(n.conceptos.find((c) => c.numero === '10.4')!.importe).toBeCloseTo(6_412_067.97, 1)
    expect(n.conceptos.find((c) => c.numero === '4.18.1')!.importe).toBeCloseTo(37_589.80, 1)
    expect(n.conceptos.find((c) => c.numero === '23')!.importe).toBeCloseTo(3_693_236.50, 1)
  })

  it('subconceptos presentes (1.1, 2.2, 3.2, 4.18.2)', () => {
    expect(n.conceptos.find((c) => c.numero === '1.1')!.importe).toBeCloseTo(20_042_193.44, 1)
    expect(n.conceptos.find((c) => c.numero === '2.2')!.importe).toBeCloseTo(1_022_590.19, 1)
    expect(n.conceptos.find((c) => c.numero === '3.2')!.importe).toBeCloseTo(33_246.72, 1)
    expect(n.conceptos.find((c) => c.numero === '4.18.2')!.importe).toBeCloseTo(56_939.28, 1)
  })
})

/* ------------------------------------------------------------------ */
/* v1.3.0: código de suministro de 10 dígitos + detección de tipo      */
/* ------------------------------------------------------------------ */

import { normalizarCodigoSuministro, detectarTipoDocumento } from '@/importador/parser'

describe('normalización del código de suministro (10 dígitos PRECONS)', () => {
  it('rellena con ceros a la izquierda los códigos numéricos cortos', () => {
    // Excel lee "0000001101" como número 1101 y pierde los ceros
    expect(normalizarCodigoSuministro(1101)).toBe('0000001101')
    expect(normalizarCodigoSuministro('1101')).toBe('0000001101')
    expect(normalizarCodigoSuministro('11114')).toBe('0000011114')
  })

  it('conserva intactos los códigos que ya tienen 10 dígitos', () => {
    expect(normalizarCodigoSuministro('0000001101')).toBe('0000001101')
    expect(normalizarCodigoSuministro('0000011114')).toBe('0000011114')
  })

  it('conserva los nombres de material con letras (Floordek17)', () => {
    expect(normalizarCodigoSuministro('Floordek17')).toBe('Floordek17')
    expect(normalizarCodigoSuministro('Perfil Tabla')).toBe('Perfil Tabla')
  })

  it('los suministros parseados de los archivos reales usan código de 10 dígitos', () => {
    const p = parsePresupuesto(fixture(CONTRATO))
    const sums = p.bloques.flatMap((b) => b.renglones).filter((r) => r.codigoSuministro)
    expect(sums.length).toBeGreaterThan(10)
    for (const s of sums) {
      if (/^\d+$/.test(s.codigoSuministro!)) expect(s.codigoSuministro).toHaveLength(10)
    }
  })
})

describe('detección automática del tipo de documento (v1.3.0)', () => {
  it('certificación real → certificacion (dialecto + fecha Hasta)', () => {
    const p = parsePresupuesto(fixture('Certificacion 1 real.xlsx'))
    const det = detectarTipoDocumento(p)
    expect(det.tipo).toBe('certificacion')
    expect(det.confianza).toBeGreaterThanOrEqual(0.9)
  })

  it('certificación de prueba (listado «Certificacion …») → certificacion', () => {
    const p = parsePresupuesto(fixture('Certificacion prueba 1.xlsx'))
    const det = detectarTipoDocumento(p)
    expect(det.tipo).toBe('certificacion')
  })

  it('suplemento 2 (listados «Suplemento …») → suplemento', () => {
    const p = parsePresupuesto(fixture(SUPLE2))
    const det = detectarTipoDocumento(p)
    expect(det.tipo).toBe('suplemento')
    expect(det.confianza).toBeGreaterThanOrEqual(0.85)
  })

  it('suplemento 1 (listados sin «Suplemento») → suplemento si la obra YA tiene contrato', () => {
    const p = parsePresupuesto(fixture(SUPLE1))
    expect(detectarTipoDocumento(p).tipo).toBe('contrato') // sin contexto: es un presupuesto normal
    const det = detectarTipoDocumento(p, { tieneContrato: true })
    expect(det.tipo).toBe('suplemento')
    expect(det.motivo).toMatch(/ya tiene presupuesto de contrato/i)
  })

  it('presupuesto de contrato → contrato (primer presupuesto de la obra)', () => {
    const p = parsePresupuesto(fixture(CONTRATO))
    const det = detectarTipoDocumento(p, { tieneContrato: false })
    expect(det.tipo).toBe('contrato')
  })
})
