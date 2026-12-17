/**
 * Tests del desglose de certificaciones (revisión de actividades sin
 * contrato, petición del propietario): clasificación por categoría y
 * consolidado de toda la obra.
 */
import { describe, it, expect } from 'vitest'
import { clasificarLineasCert, consolidarNoContratadas } from '@suite/modulo-controlobra'
import type { Partida, LineaCertificacion, Certificacion } from '@suite/modulo-controlobra'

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
  id: over.id ?? `l-${Math.random().toString(36).slice(2, 8)}`,
  certificacionId: over.certificacionId ?? 'cert-1',
  obraId: 'obra-1',
  partidaId: over.partidaId ?? null,
  descripcion: over.descripcion ?? 'x',
  um: over.um ?? 'm2',
  precioUnitario: over.precioUnitario ?? 0,
  importe: over.importe ?? over.cantidad * (over.precioUnitario ?? 0),
  createdAt: '2026-02-01T00:00:00Z',
  ...over,
})

const mkCert = (over: Partial<Certificacion> & Pick<Certificacion, 'numero'>): Certificacion => ({
  ...{ numero: over.numero, id: `cert-${over.numero}` },
  ...over,
  obraId: 'obra-1',
  periodo: 'Enero 2026',
  fecha: '2026-01-31T00:00:00Z',
  fechaRegistro: '2026-02-01T00:00:00Z',
  montoCUP: 0, montoRenglonesCUP: 0,
  analisis: {
    excesos: [], nActividadesExceso: 0, valorExcesoCUP: 0,
    valorCertificadoCUP: 0, valorTotalCUP: 0, valorSuministrosCUP: 0,
    nLineas: 0, nLineasSuministro: 0, nNoEncontradas: 0, noEncontradas: [],
  },
  createdAt: '2026-02-01T00:00:00Z', updatedAt: '2026-02-01T00:00:00Z', rev: 1, deleted: 0,
  ...over,
})

const partidaA = mkPartida({ codigo: '047111', cantidad: 100, precioUnitario: 50 })

describe('clasificación de líneas de una certificación', () => {
  it('separa contratadas / excedidas / no contratadas / suministros (unidad = actividad)', () => {
    // La misma actividad en dos filas del Excel se AGRUPA: acumulado 30+80=110
    // contra techo 100 → UNA actividad excedida con 10 de exceso (nunca doble).
    const lineas = [
      mkLinea({ id: 'l1', partidaId: partidaA.id, codigo: '047111', cantidad: 30, precioUnitario: 50 }),
      mkLinea({ id: 'l2', partidaId: partidaA.id, codigo: '047111', cantidad: 80, precioUnitario: 50 }),
      mkLinea({ id: 'l3', partidaId: null, codigo: '999999', cantidad: 5, precioUnitario: 100, descripcion: 'No contratada' }),
      mkLinea({ id: 'l4', codigo: '047111', codigoSuministro: 'Cemento', cantidad: 2, precioUnitario: 200 }),
    ]
    const d = clasificarLineasCert([partidaA], lineas, { id: 'cert-1' })
    expect(d.contratadas).toHaveLength(0)
    expect(d.excedidas).toHaveLength(1)
    expect(d.excedidas[0].nLineas).toBe(2)
    expect(d.noContratadas).toHaveLength(1)
    expect(d.suministros).toHaveLength(1)
    expect(d.valorNoContratadasCUP).toBe(500)
    // exceso = min(certifica ahora, acumulado − techo) = min(110, 10) = 10
    expect(d.excedidas[0].excesoCantidad).toBe(10)
    expect(d.excedidas[0].certificadoAcumulado).toBe(110)
    expect(d.excedidas[0].contratado).toBe(100)
    expect(d.valorExcedidasCUP).toBe(500)
  })

  it('actividad dentro del techo queda «contratada» con su restante', () => {
    const lineas = [mkLinea({ partidaId: partidaA.id, codigo: '047111', cantidad: 30, precioUnitario: 50 })]
    const d = clasificarLineasCert([partidaA], lineas, { id: 'cert-1' })
    expect(d.contratadas).toHaveLength(1)
    expect(d.contratadas[0].contratado).toBe(100)
    expect(d.contratadas[0].certificadoAcumulado).toBe(30)
    expect(d.excedidas).toHaveLength(0)
  })

  it('solo cuenta las líneas de la certificación pedida (ignora otras certs)', () => {
    const lineas = [
      mkLinea({ id: 'l1', partidaId: partidaA.id, codigo: '047111', cantidad: 10, precioUnitario: 50 }),
      mkLinea({ id: 'l2', certificacionId: 'cert-2', partidaId: partidaA.id, codigo: '047111', cantidad: 20, precioUnitario: 50 }),
    ]
    const d = clasificarLineasCert([partidaA], lineas, { id: 'cert-1' })
    expect(d.contratadas).toHaveLength(1)
    expect(d.contratadas[0].certificadoAcumulado).toBe(30) // 10 + 20 de la otra cert
  })

  it('la línea que empieza el exceso lo carga entera si el techo ya estaba agotado', () => {
    const partidas = [mkPartida({ codigo: '047111', cantidad: 50, precioUnitario: 10 })]
    // cert 1 consume 50 (techo justo); cert 2 certifica 20 más → todo exceso
    const lineas = [
      mkLinea({ id: 'l1', certificacionId: 'cert-1', partidaId: partidas[0].id, codigo: '047111', cantidad: 50, precioUnitario: 10 }),
      mkLinea({ id: 'l2', certificacionId: 'cert-2', partidaId: partidas[0].id, codigo: '047111', cantidad: 20, precioUnitario: 10 }),
    ]
    const d = clasificarLineasCert(partidas, lineas, { id: 'cert-2' })
    expect(d.excedidas).toHaveLength(1)
    expect(d.excedidas[0].excesoCantidad).toBe(20)
    expect(d.excedidas[0].certificadoAcumulado).toBe(70)
  })

  it('el techo suma contrato + suplemento del mismo código', () => {
    const contrato = mkPartida({ codigo: '047111', cantidad: 40, precioUnitario: 10 })
    const supl = mkPartida({ codigo: '047111', cantidad: 60, precioUnitario: 10, origen: { tipo: 'suplemento', suplementoId: 's1', numeroSuplemento: 1 } })
    const lineas = [mkLinea({ partidaId: supl.id, codigo: '047111', cantidad: 90, precioUnitario: 10 })]
    const d = clasificarLineasCert([contrato, supl], lineas, { id: 'cert-1' })
    expect(d.contratadas).toHaveLength(1)
    expect(d.contratadas[0].contratado).toBe(100)
  })
})

describe('consolidado de no contratadas de toda la obra', () => {
  it('agrupa por código, suma importes y lista las certificaciones', () => {
    const certs = [mkCert({ id: 'cert-1', numero: 1 }), mkCert({ id: 'cert-2', numero: 2 })]
    const lineas = [
      mkLinea({ certificacionId: 'cert-1', partidaId: null, codigo: '999999', cantidad: 5, precioUnitario: 100, importe: 500, descripcion: 'Sin contrato A' }),
      mkLinea({ certificacionId: 'cert-2', partidaId: null, codigo: '999999', cantidad: 3, precioUnitario: 100, importe: 300 }),
      mkLinea({ certificacionId: 'cert-2', partidaId: null, codigo: '888888', cantidad: 1, precioUnitario: 2000, importe: 2000, descripcion: 'Sin contrato B' }),
      // estas NO cuentan: matcheadas y suministros
      mkLinea({ partidaId: partidaA.id, codigo: '047111', cantidad: 1, precioUnitario: 50 }),
      mkLinea({ partidaId: null, codigoSuministro: 'Cemento', codigo: '047111', cantidad: 1, precioUnitario: 50 }),
    ]
    const c = consolidarNoContratadas(certs, lineas)
    expect(c).toHaveLength(2)
    // ordenado por importe descendente
    expect(c[0].codigo).toBe('888888')
    expect(c[1].codigo).toBe('999999')
    expect(c[1].cantidad).toBe(8)
    expect(c[1].importe).toBe(800)
    expect(c[1].nCertificaciones).toBe(2)
    expect(c[1].certificaciones).toEqual([1, 2])
  })

  it('devuelve lista vacía cuando toda la certificación está dentro del contrato', () => {
    const certs = [mkCert({ id: 'cert-1', numero: 1 })]
    const lineas = [mkLinea({ partidaId: partidaA.id, codigo: '047111', cantidad: 1, precioUnitario: 50 })]
    expect(consolidarNoContratadas(certs, lineas)).toHaveLength(0)
  })
})
