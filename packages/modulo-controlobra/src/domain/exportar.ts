/**
 * ============================================================================
 * EXPORTACIÓN DE LA HOJA DE RESUMEN — Excel multi-hoja (SheetJS)
 * ============================================================================
 * Genera el informe completo de la obra en un solo .xlsx descargable
 * (funciona offline, sin servidor):
 *
 *   Resumen        → datos de la obra + presupuesto + certificaciones + control
 *   Saldos         → una fila por actividad (cantidades, importes, % y estado)
 *   Alertas        → excedidas + al límite del techo (≥90% sin exceder)
 *   Certificaciones→ una fila por certificación presentada
 *   No contratadas → actividades certificadas sin contrato/suplemento (obra)
 *   Normativa      → tabla resumen del constructor (si está importada)
 *
 * Los constructores de filas (aoa*) y el workbook son FUNCIONES PURAS
 * (testeables en Node); solo `exportarObraExcel` toca el navegador
 * (descarga vía XLSX.writeFile).
 * ============================================================================
 */
import * as XLSX from 'xlsx'
import type {
  Certificacion, ConceptoNormativo, ComparacionNormativa, LineaCertificacion, Obra,
  SaldoPartida, ResumenObra,
} from '../shared/types'
import { estadoActividad, resumirAlertas } from './motor'
import { consolidarNoContratadas } from './desglose-cert'

/* ---------- Formatos numéricos de celda ---------- */
const FMT_MONEY = '#,##0.00'
const FMT_QTY = '#,##0.###'
const FMT_PCT = '0.0"%"'

/* ------------------------------------------------------------------ */
/* Utilidades puras                                                     */
/* ------------------------------------------------------------------ */

/** Sanea un texto para usarlo en nombre de archivo (Windows/Excel).
 *  Elimina los caracteres prohibidos y colapsa espacios; los espacios se
 *  conservan (son legales y más legibles en las descargas). */
export function sanearArchivo(s: string): string {
  return s.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Nombre de archivo del informe: «Hoja de resumen - Obra - YYYY-MM-DD.xlsx» */
export function nombreArchivo(obra: Obra, hoy: string = new Date().toISOString().slice(0, 10)): string {
  return `Hoja de resumen - ${sanearArchivo(obra.nombre)} - ${hoy}.xlsx`
}

function fechaLarga(): string {
  return new Date().toLocaleDateString('es-CU', { day: '2-digit', month: 'long', year: 'numeric' })
}

/* ------------------------------------------------------------------ */
/* Hoja «Resumen» — datos + presupuesto + certificaciones + control     */
/* ------------------------------------------------------------------ */

export function aoaResumen(obra: Obra, r: ResumenObra, alertas: ReturnType<typeof resumirAlertas>): (string | number)[][] {
  const ultima = r.ultimaCertificacion ? `No. ${r.ultimaCertificacion.numero} · ${r.ultimaCertificacion.periodo}` : '—'
  return [
    ['DATOS DE LA OBRA', ''],
    ['Obra', obra.nombre],
    ['Constructor', obra.constructor],
    ['Contrato', obra.numeroContrato],
    ['Código de obra', obra.codigoObra || '—'],
    ['Objeto de obra', obra.objetoObra || '—'],
    ['Ubicación', obra.ubicacion || '—'],
    ['Inversionista', obra.inversionista || '—'],
    ['Fecha de emisión', fechaLarga()],
    [],
    ['PRESUPUESTO', ''],
    ['Presupuesto de contrato (CUP)', r.presupuestoContratoCUP],
    ['Suplementos (CUP)', r.presupuestoSuplementosCUP],
    ['Presupuesto total (CUP)', r.presupuestoTotalCUP],
    ['   · Renglones certificables (CUP)', r.presupuestoRenglonesCUP],
    ['   · Suministros / materiales (CUP)', r.presupuestoSuministrosCUP],
    [],
    ['CERTIFICACIONES', ''],
    ['Certificado acumulado (CUP)', r.certificadoAcumuladoCUP],
    ['   · Certificado en renglones (CUP)', r.certificadoRenglonesCUP],
    ['   · Certificado en suministros (CUP)', r.certificadoSuministrosCUP],
    ['Saldo por certificar (CUP)', r.saldoPorCertificarCUP],
    ['% ejecutado', r.pctEjecutado],
    ['No. de certificaciones', r.nCertificaciones],
    ['Última certificación', ultima],
    [],
    ['CONTROL', ''],
    ['Actividades excedidas', r.nPartidasExcedidas],
    ['Valor de excesos (CUP)', r.valorTotalExcesosCUP],
    ['Actividades al límite (≥90% sin exceder)', alertas.alLimite.length],
    ['Pendiente en actividades al límite (CUP)', alertas.pendienteAlLimiteCUP],
  ]
}

/* ------------------------------------------------------------------ */
/* Hoja «Saldos» — una fila por actividad + totales                     */
/* ------------------------------------------------------------------ */

const CAB_SALDOS = [
  'Código', 'Descripción', 'UM', 'Etapa',
  'Contratado', 'Certificado acum.', 'Saldo', '% Ejec.',
  'Importe contratado (CUP)', 'Importe certificado (CUP)', 'Importe saldo (CUP)', 'Estado',
]

export function aoaSaldos(saldos: SaldoPartida[]): (string | number)[][] {
  const filas: (string | number)[][] = [CAB_SALDOS]
  for (const s of saldos) {
    filas.push([
      s.codigo, s.descripcion, s.um, s.etapa || '',
      s.contratado, s.certificadoAcumulado, s.saldoCantidad, s.pctEjecutado,
      s.importeContratado, s.importeCertificado, s.importeSaldo, estadoActividad(s),
    ])
  }
  const t = saldos.reduce((a, s) => ({
    cant: a.cant + s.contratado, cert: a.cert + s.certificadoAcumulado, saldo: a.saldo + s.saldoCantidad,
    ic: a.ic + s.importeContratado, ice: a.ice + s.importeCertificado, is: a.is + s.importeSaldo,
  }), { cant: 0, cert: 0, saldo: 0, ic: 0, ice: 0, is: 0 })
  filas.push([
    'TOTAL', `${saldos.length} actividades`, '', '',
    t.cant, t.cert, t.saldo, t.ic > 0 ? (t.ice / t.ic) * 100 : 0,
    t.ic, t.ice, t.is, '',
  ])
  return filas
}

/* ------------------------------------------------------------------ */
/* Hoja «Alertas» — excedidas + al límite                               */
/* ------------------------------------------------------------------ */

export function aoaAlertas(alertas: ReturnType<typeof resumirAlertas>): (string | number)[][] {
  const filas: (string | number)[][] = []
  filas.push(['ACTIVIDADES EXCEDIDAS', ''])
  if (alertas.excedidas.length === 0) {
    filas.push(['Ninguna actividad está excedida. ✓', ''])
  } else {
    filas.push(['Código', 'Descripción', 'UM', 'Contratado', 'Certificado acum.', 'Exceso (cant)', 'Valor exceso (CUP)'])
    for (const s of alertas.excedidas) {
      filas.push([
        s.codigo, s.descripcion, s.um, s.contratado, s.certificadoAcumulado,
        s.certificadoAcumulado - s.contratado,
        Math.max(0, s.importeCertificado - s.importeContratado),
      ])
    }
  }
  filas.push([])
  filas.push(['ACTIVIDADES AL LÍMITE DEL TECHO (≥90% sin exceder)', ''])
  if (alertas.alLimite.length === 0) {
    filas.push(['Ninguna actividad está al límite. ✓', ''])
  } else {
    filas.push(['Código', 'Descripción', 'UM', 'Contratado', 'Certificado acum.', 'Pendiente (cant)', '% Ejec.', 'Pendiente (CUP)'])
    for (const s of alertas.alLimite) {
      filas.push([
        s.codigo, s.descripcion, s.um, s.contratado, s.certificadoAcumulado,
        Math.max(0, s.saldoCantidad), s.pctEjecutado, Math.max(0, s.importeSaldo),
      ])
    }
  }
  return filas
}

/* ------------------------------------------------------------------ */
/* Hoja «Certificaciones» — una fila por certificación + totales         */
/* ------------------------------------------------------------------ */

export function aoaCertificaciones(certs: Certificacion[]): (string | number)[][] {
  const filas: (string | number)[][] = [
    ['Nº', 'Periodo', 'Fecha registro', 'Valor total (CUP)', 'Renglones (CUP)', 'Suministros (CUP)',
      'Actividades en exceso', 'Valor exceso (CUP)', 'No presupuestadas'],
  ]
  const sorted = [...certs].sort((a, b) => a.numero - b.numero)
  for (const c of sorted) {
    filas.push([
      c.numero, c.periodo,
      new Date(c.fechaRegistro).toLocaleDateString('es-CU'),
      c.montoCUP, c.montoRenglonesCUP, Math.max(0, c.montoCUP - c.montoRenglonesCUP),
      c.analisis.nActividadesExceso, c.analisis.valorExcesoCUP, c.analisis.nNoEncontradas,
    ])
  }
  const t = sorted.reduce((a, c) => ({
    total: a.total + c.montoCUP, ren: a.ren + c.montoRenglonesCUP,
    exc: a.exc + c.analisis.valorExcesoCUP,
  }), { total: 0, ren: 0, exc: 0 })
  filas.push(['TOTAL', `${sorted.length} certificaciones`, '', t.total, t.ren, t.total - t.ren, '', t.exc, ''])
  return filas
}

/* ------------------------------------------------------------------ */
/* Hoja «No contratadas» — certificadas sin contrato/suplemento (obra)  */
/* ------------------------------------------------------------------ */

/**
 * Consolidado de TODA la obra: una fila por código RC certificado que no
 * está en el presupuesto (partidaId=null en sus líneas), con el total
 * acumulado y las certificaciones donde apareció. Devuelve null si no hay
 * ninguna (la hoja no se crea) — así el informe queda idéntico al de hoy
 * en obras sin el problema.
 */
export function aoaNoContratadas(
  certs: Certificacion[],
  lineas: LineaCertificacion[],
): (string | number)[][] | null {
  const consolidado = consolidarNoContratadas(certs, lineas)
  if (!consolidado.length) return null
  const filas: (string | number)[][] = [
    ['Código', 'Descripción', 'UM', 'Cantidad total', 'Precio unitario (CUP)',
      'Importe sin contrato (CUP)', 'Aparece en Nº certificaciones'],
  ]
  for (const n of consolidado) {
    filas.push([
      n.codigo, n.descripcion, n.um, n.cantidad, n.precioUnitario, n.importe,
      n.certificaciones.join(', '),
    ])
  }
  const total = consolidado.reduce((a, n) => a + n.importe, 0)
  filas.push(['TOTAL', `${consolidado.length} actividades sin contrato`, '', '', '', total, ''])
  return filas
}

/* ------------------------------------------------------------------ */
/* Hoja «Normativa» — tabla resumen del constructor (si existe)          */
/* ------------------------------------------------------------------ */

export function aoaNormativa(
  conceptos: ConceptoNormativo[],
  comparacion: ComparacionNormativa | undefined,
  certificadoAcumuladoCUP: number,
): (string | number)[][] | null {
  if (conceptos.length === 0) return null
  const ordenados = [...conceptos].sort((a, b) => a.numero.localeCompare(b.numero, undefined, { numeric: true }))
  const total = ordenados.reduce((a, c) => a + c.importeCUP, 0)
  const filas: (string | number)[][] = [
    ['No.', 'Concepto', 'Importe (CUP)', '% de la tabla'],
  ]
  for (const c of ordenados) {
    filas.push([c.numero, c.descripcion, c.importeCUP, total > 0 ? (c.importeCUP / total) * 100 : 0])
  }
  filas.push(['', 'TOTAL DE LA TABLA RESUMEN', total, 100])
  filas.push([])
  filas.push(['CONTROL DEL PRECIO DEL SERVICIO (concepto 17)', ''])
  filas.push(['Tope normativo (CUP)', comparacion?.valorNormativaCUP ?? '—'])
  filas.push(['Certificado acumulado (CUP)', certificadoAcumuladoCUP])
  if (comparacion) {
    filas.push(['Diferencia (CUP)', comparacion.diferenciaCUP])
    filas.push(['Estado', comparacion.pasado ? 'PASADO' : 'Dentro del tope'])
  }
  return filas
}

/* ------------------------------------------------------------------ */
/* Ensamblado del workbook (puro) + descarga (efecto)                    */
/* ------------------------------------------------------------------ */

function aplicarFormatoNumerico(ws: XLSX.WorkSheet, fmts: Record<number, string>): void {
  // key de celda tipo "B7" → índice de columna (A=0, B=1…), sin depender
  // de internals de SheetJS (decode_address no existe en todas las builds).
  const colDe = (key: string): number | null => {
    const m = /^([A-Z]+)(\d+)$/.exec(key)
    if (!m) return null
    return m[1].split('').reduce((a, c) => a * 26 + (c.charCodeAt(0) - 64), 0) - 1
  }
  for (const key of Object.keys(ws)) {
    if (key.startsWith('!')) continue
    const c = colDe(key)
    if (c == null) continue
    const fmt = fmts[c]
    if (fmt && typeof ws[key].v === 'number') ws[key].z = fmt
  }
}

export function construirWorkbook(
  obra: Obra,
  r: ResumenObra,
  saldos: SaldoPartida[],
  certs: Certificacion[],
  conceptos: ConceptoNormativo[],
  comparacion: ComparacionNormativa | undefined,
  lineas: LineaCertificacion[] = [],
): XLSX.WorkBook {
  const alertas = resumirAlertas(saldos)
  const wb = XLSX.utils.book_new()

  // Resumen
  const wsRes = XLSX.utils.aoa_to_sheet(aoaResumen(obra, r, alertas))
  wsRes['!cols'] = [{ wch: 36 }, { wch: 30 }]
  aplicarFormatoNumerico(wsRes, { 1: FMT_MONEY })
  // % ejecutado y conteos van sin formato monetario
  XLSX.utils.book_append_sheet(wb, wsRes, 'Resumen')

  // Saldos
  const wsSal = XLSX.utils.aoa_to_sheet(aoaSaldos(saldos))
  wsSal['!cols'] = [
    { wch: 10 }, { wch: 46 }, { wch: 6 }, { wch: 24 },
    { wch: 12 }, { wch: 15 }, { wch: 12 }, { wch: 9 },
    { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 11 },
  ]
  aplicarFormatoNumerico(wsSal, { 4: FMT_QTY, 5: FMT_QTY, 6: FMT_QTY, 7: FMT_PCT, 8: FMT_MONEY, 9: FMT_MONEY, 10: FMT_MONEY })
  wsSal['!autofilter'] = { ref: `A1:L${saldos.length + 1}` }
  XLSX.utils.book_append_sheet(wb, wsSal, 'Saldos')

  // Alertas
  const wsAle = XLSX.utils.aoa_to_sheet(aoaAlertas(alertas))
  wsAle['!cols'] = [{ wch: 10 }, { wch: 46 }, { wch: 6 }, { wch: 12 }, { wch: 15 }, { wch: 13 }, { wch: 9 }, { wch: 16 }]
  aplicarFormatoNumerico(wsAle, { 3: FMT_QTY, 4: FMT_QTY, 5: FMT_QTY, 6: FMT_PCT })
  XLSX.utils.book_append_sheet(wb, wsAle, 'Alertas')

  // Certificaciones
  const wsCer = XLSX.utils.aoa_to_sheet(aoaCertificaciones(certs))
  wsCer['!cols'] = [{ wch: 6 }, { wch: 18 }, { wch: 14 }, { wch: 17 }, { wch: 17 }, { wch: 17 }, { wch: 14 }, { wch: 17 }, { wch: 15 }]
  aplicarFormatoNumerico(wsCer, { 3: FMT_MONEY, 4: FMT_MONEY, 5: FMT_MONEY, 7: FMT_MONEY })
  XLSX.utils.book_append_sheet(wb, wsCer, 'Certificaciones')

  // No contratadas (solo si la obra tiene líneas sin contrato)
  const aoaNC = aoaNoContratadas(certs, lineas)
  if (aoaNC) {
    const wsNC = XLSX.utils.aoa_to_sheet(aoaNC)
    wsNC['!cols'] = [{ wch: 10 }, { wch: 52 }, { wch: 6 }, { wch: 15 }, { wch: 18 }, { wch: 22 }, { wch: 16 }]
    aplicarFormatoNumerico(wsNC, { 3: FMT_QTY, 4: FMT_MONEY, 5: FMT_MONEY })
    wsNC['!autofilter'] = { ref: `A1:G${aoaNC.length}` }
    XLSX.utils.book_append_sheet(wb, wsNC, 'No contratadas')
  }

  // Normativa (solo si hay conceptos importados)
  const aoaN = aoaNormativa(conceptos, comparacion, r.certificadoAcumuladoCUP)
  if (aoaN) {
    const wsNor = XLSX.utils.aoa_to_sheet(aoaN)
    wsNor['!cols'] = [{ wch: 8 }, { wch: 52 }, { wch: 18 }, { wch: 12 }]
    aplicarFormatoNumerico(wsNor, { 2: FMT_MONEY, 3: FMT_PCT })
    XLSX.utils.book_append_sheet(wb, wsNor, 'Normativa')
  }

  return wb
}

/** Descarga el informe .xlsx en el navegador. Devuelve el nombre usado. */
export function exportarObraExcel(
  obra: Obra,
  r: ResumenObra,
  saldos: SaldoPartida[],
  certs: Certificacion[],
  conceptos: ConceptoNormativo[],
  comparacion: ComparacionNormativa | undefined,
  lineas: LineaCertificacion[] = [],
): string {
  const wb = construirWorkbook(obra, r, saldos, certs, conceptos, comparacion, lineas)
  const nombre = nombreArchivo(obra)
  XLSX.writeFile(wb, nombre, { compression: true })
  return nombre
}
