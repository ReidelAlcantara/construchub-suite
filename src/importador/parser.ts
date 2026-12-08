/**
 * ============================================================================
 * IMPORTADOR INTELIGENTE DE EXCEL — Formato PRECONS III (Cuba)
 * ============================================================================
 * Estructura que detecta (validada con archivos reales del Hotel Colony):
 *
 *   Fila 3:  "Constructor: Mipyme Los Velazquez"
 *   Fila 6:  "Obra :  02603 Hotel Colony"
 *   Fila 7:  "Listado de Cantidades : Puente sobre el Mar"
 *   Fila 9:  Cabeceras: RC/UO | Suministro | Descripción | UM | Cantidad |
 *            Costo Unit | Costo Total | % Cantidades
 *   Fila 10: "Brigada:" 001 MIPYME
 *   Fila 11: "Etapa:" 1002 Trabajos preliminares
 *   Filas:   Renglones (solo col A) y Suministros (col A + col B)
 *   Totales: "Total del RC / UO:", "Total Etapa o Especialidad:",
 *            "Total Brigada:", "Total del Listado de Cantidades:",
 *            "Total General:", "Total General Obra"
 *   Leyenda al final.
 *
 * Un mismo archivo puede contener VARIOS listados de cantidades (suplemento 2
 * real: "Suplemento Fosa", "Suplemento Registro No 1", "Suplemento Registro No 2").
 *
 * El importador NO depende de posiciones fijas: localiza la fila de cabeceras
 * por fuzzy matching, identifica columnas por su texto y adapta el ancho.
 * ============================================================================
 */
import * as XLSX from 'xlsx'
import type { ImportPreview, TipoDocumento } from '@/shared/types'

/* ------------------------------------------------------------------ */
/* Tipos internos del parser                                           */
/* ------------------------------------------------------------------ */

export interface FilaRenglon {
  codigo: string          // código RC/UO de 6 dígitos
  codigoSuministro?: string
  descripcion: string
  um: string
  cantidad: number
  precioUnitario: number
  importe: number
  etapa: string
  brigada: string
  listado: string
}

export interface BloqueListado {
  nombre: string
  renglones: FilaRenglon[]
  totalListado?: number
}

export interface PresupuestoParseado {
  cabecera: {
    constructora?: string
    obra?: string
    codigoObra?: string
    listado?: string
    fecha?: string
    /** Certificaciones: fecha "Hasta" (fin del periodo certificado) */
    periodo?: string
  }
  bloques: BloqueListado[]
  totales: { totalGeneral?: number; totalListado?: number; totalBrigada?: number; totalGeneralObra?: number }
  nIgnoradas: number
  advertencias: string[]
  /** Hoja activa usada */
  sheetName: string
  /** true si el archivo usa el dialecto de certificaciones ("Total de los Listados de Cantidades") */
  dialectoCertificacion?: boolean
}

/* ------------------------------------------------------------------ */
/* Utilidades de normalización y fuzzy matching                        */
/* ------------------------------------------------------------------ */

const norm = (v: unknown): string =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()

/** Quita acentos para fuzzy matching (Descripción vs DESCRIPCION) */
const deaccent = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Quita asterisco inicial y espacios de descripciones PRECONS ("* DE TABLAZON…") */
const cleanDesc = (s: string): string => s.replace(/^\*\s*/, '').trim()

/** Similitud Dice (bigramas) 0..1 — robusta para cabeceras con typos */
export function similarity(a: string, b: string): number {
  a = deaccent(a.toLowerCase().replace(/\s+/g, ''))
  b = deaccent(b.toLowerCase().replace(/\s+/g, ''))
  if (a === b) return 1
  if (a.length < 2 || b.length < 2) return 0
  const bigrams = (s: string) => {
    const m = new Map<string, number>()
    for (let i = 0; i < s.length - 1; i++) {
      const g = s.slice(i, i + 2)
      m.set(g, (m.get(g) || 0) + 1)
    }
    return m
  }
  const ma = bigrams(a), mb = bigrams(b)
  let inter = 0
  for (const [g, n] of ma) inter += Math.min(n, mb.get(g) || 0)
  return (2 * inter) / (a.length - 1 + b.length - 1)
}

/** ¿Es un código RC/UO válido? Exactamente 6 dígitos PRECONS III */
export function esCodigoRC(v: unknown): boolean {
  const s = norm(v)
  return /^\d{6}$/.test(s)
}

/** ¿Es un código de suministro? 7-10 dígitos, típicamente "0000001101" */
export function esCodigoSuministro(v: unknown): boolean {
  const s = norm(v)
  return /^\d{7,10}$/.test(s)
}

/**
 * Normaliza el identificador de un suministro a su código PRECONS canónico de
 * 10 dígitos. Excel suele leer "0000001101" como número 1101 y pierde los
 * ceros a la izquierda: si la celda trae solo dígitos (1-10), se rellena a 10
 * dígitos. Los identificadores con letras (nombres de material tipo
 * "Floordek17") se conservan tal cual.
 */
export function normalizarCodigoSuministro(v: unknown): string {
  const s = norm(v)
  if (/^\d{1,10}$/.test(s)) return s.padStart(10, '0')
  return s
}

/**
 * Detección automática del tipo de documento PRECONS a partir del parseo:
 *  - certificacion: dialecto con "Total de los Listados de Cantidades",
 *    cabecera con fecha "Hasta :" o listado/etapa que menciona «Certificación».
 *  - suplemento: algún listado/bloque menciona "Suplemento", o bien la obra
 *    YA tiene presupuesto de contrato (un presupuesto adicional entonces es
 *    casi seguro un suplemento, pues el contrato es único por obra).
 *  - contrato: el resto (primer presupuesto por renglones del constructor).
 * Devuelve tipo + confianza + motivo entendible para la UI.
 */
export function detectarTipoDocumento(
  p: PresupuestoParseado,
  ctx?: { tieneContrato?: boolean },
): { tipo: TipoDocumento; confianza: number; motivo: string } {
  const esCert = p.dialectoCertificacion
    || !!p.cabecera.periodo
    || /certificacion/i.test(p.cabecera.listado || '')
    || p.bloques.some((b) => /certificacion/i.test(b.nombre))
  if (esCert) {
    const motivos: string[] = []
    if (p.dialectoCertificacion) motivos.push('total «de los Listados de Cantidades»')
    if (p.cabecera.periodo) motivos.push('cabecera con fecha «Hasta»')
    if (/certificacion/i.test(p.cabecera.listado || '')) motivos.push(`listado «${p.cabecera.listado}»`)
    return { tipo: 'certificacion', confianza: 0.9, motivo: `Formato de certificación (${motivos.join(' · ')})` }
  }
  const nombraSuplemento = p.bloques.some((b) => /suplemento/i.test(b.nombre))
    || /suplemento/i.test(p.cabecera.listado || '')
  if (nombraSuplemento) {
    return { tipo: 'suplemento', confianza: 0.85, motivo: 'Los listados mencionan «Suplemento»' }
  }
  if (ctx?.tieneContrato) {
    return {
      tipo: 'suplemento', confianza: 0.75,
      motivo: 'La obra ya tiene presupuesto de contrato: un presupuesto adicional suele ser un suplemento',
    }
  }
  return { tipo: 'contrato', confianza: 0.6, motivo: 'Presupuesto sin marcadores de suplemento ni certificación' }
}

const toNum = (v: unknown): number => {
  if (typeof v === 'number' && isFinite(v)) return v
  const s = norm(v).replace(/[^\d.,-]/g, '')
  if (!s) return NaN
  // Excel español usa coma decimal; inglés, punto. Detectar el último separador.
  const lastComma = s.lastIndexOf(','), lastDot = s.lastIndexOf('.')
  let t = s
  if (lastComma > lastDot) t = s.replace(/\./g, '').replace(',', '.')
  else t = s.replace(/,/g, '')
  const n = parseFloat(t)
  return isFinite(n) ? n : NaN
}

/* ------------------------------------------------------------------ */
/* Detección de columnas por fuzzy matching de cabeceras               */
/* ------------------------------------------------------------------ */

export interface ColumnasDetectadas {
  codigo?: number       // "RC/UO"
  suministro?: number   // "Suministro"
  descripcion?: number  // "Descripción" (celda fusionada, puede ocupar varias)
  um?: number           // "UM"
  cantidad?: number     // "Cantidad"
  precioUnit?: number   // "Costo Unit"
  importe?: number      // "Costo Total" / "Importe"
  headerRow: number
}

const TARGETS: { key: keyof Omit<ColumnasDetectadas, 'headerRow' | 'descripcion'> | 'desc'; label: string }[] = [
  { key: 'codigo', label: 'rc/uo' },
  { key: 'suministro', label: 'suministro' },
  { key: 'um', label: 'um' },
  { key: 'cantidad', label: 'cantidad' },
  { key: 'precioUnit', label: 'costo unit' },
  { key: 'importe', label: 'costo total' },
  { key: 'desc', label: 'descripcion' },
]

/**
 * Localiza la fila de cabeceras y sus columnas. Estrategia:
 * 1. Busca en las primeras 40 filas una celda "RC/UO" (o similar ≥0.7).
 * 2. A partir de esa celda, mapea cada columna por fuzzy matching con los rótulos.
 * 3. La descripción puede estar fusionada: se toma la primera col con match y
 *    el texto real de las filas puede caer en cualquier col del rango fusionado.
 */
export function detectarColumnas(rows: unknown[][]): ColumnasDetectadas | null {
  const maxScan = Math.min(rows.length, 60)
  for (let r = 0; r < maxScan; r++) {
    const row = rows[r] || []
    for (let c = 0; c < row.length; c++) {
      if (similarity(norm(row[c]), 'RC/UO') >= 0.7) {
        // Encontrada la cabecera; mapear columnas siguientes
        const det: ColumnasDetectadas = { headerRow: r }
        let descAssigned = false
        for (let cc = 0; cc < Math.min(row.length, 20); cc++) {
          const txt = norm(row[cc])
          if (!txt) continue
          for (const t of TARGETS) {
            if (t.key === 'desc') {
              if (!descAssigned && similarity(txt, 'descripcion') >= 0.7) {
                det.descripcion = cc
                descAssigned = true
              }
            } else if (det[t.key] === undefined && similarity(txt, t.label) >= 0.7) {
              ;(det as any)[t.key] = cc
            }
          }
        }
        // Mínimo indispensable: código, cantidad y descripción (por texto de fila)
        if (det.codigo !== undefined && det.cantidad !== undefined) return det
      }
    }
  }
  return null
}

/* ------------------------------------------------------------------ */
/* Parser principal de presupuesto PRECONS III                         */
/* ------------------------------------------------------------------ */

/**
 * Parsea un Excel de presupuesto (contrato o suplemento).
 * No distingue: eso lo decide el usuario/orquestador según el tipo de documento.
 */
export function parsePresupuesto(data: ArrayBuffer | Uint8Array): PresupuestoParseado {
  const wb = XLSX.read(data, { type: 'array', cellDates: true })
  // Hoja con más filas con códigos RC = la buena (puede haber hojas de portada)
  let best: { name: string; rows: unknown[][]; nRC: number } | null = null
  for (const name of wb.SheetNames) {
    const rows: unknown[][] = XLSX.utils.sheet_to_json(wb.Sheets[name], {
      header: 1, raw: true, defval: null, blankrows: true,
    })
    let nRC = 0
    for (const row of rows.slice(0, 80)) if (esCodigoRC(row?.[0])) nRC++
    if (!best || nRC > best.nRC) best = { name, rows, nRC }
  }
  if (!best || best.nRC === 0) {
    throw new Error('No se encontró ninguna hoja con renglones constructivos (códigos RC/UO). ¿Es un presupuesto PRECONS III?')
  }
  const { rows } = best
  const advertencias: string[] = []

  const det = detectarColumnas(rows)
  if (!det) throw new Error('No se pudo localizar la fila de cabeceras (RC/UO, Cantidad, Costo…). El formato del archivo no parece PRECONS III.')
  if (det.importe === undefined || det.precioUnit === undefined) {
    advertencias.push('No se detectaron columnas de precio/importe; se calcularán como cantidad × precio disponible.')
  }

  const colCodigo = det.codigo!
  const colSum = det.suministro ?? (colCodigo + 1) // habitualmente B
  const colDesc = det.descripcion ?? 2             // habitualmente C (fusión C:G)
  const colUM = det.um ?? 7
  const colCant = det.cantidad!
  const colPU = det.precioUnit ?? 9
  const colImp = det.importe ?? 10

  const cab: PresupuestoParseado['cabecera'] = {}
  let cabeceraConstructorLeida = false
  let etapaActual = ''
  let brigadaActual = ''
  let bloqueActual = ''
  const bloques: BloqueListado[] = []
  let nIgnoradas = 0
  const totales: PresupuestoParseado['totales'] = {}
  /** Dialecto de certificación: el total global se llama "Total de los Listados de Cantidades :" */
  let dialectoCertificacion = false
  // "Total General" aparece una vez POR LISTADO; el general de obra es la suma
  let totalGeneralListados = 0

  const ensureBloque = (nombre: string): BloqueListado => {
    let b = bloques.find((x) => x.nombre === nombre)
    if (!b) { b = { nombre, renglones: [] }; bloques.push(b) }
    return b
  }

  // Escaneo desde la fila 1: la cabecera (Constructor/Obra/Listado) está ANTES
  // de la fila de cabeceras RC/UO; los renglones vienen después.
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || []
    const all = row.map(norm)
    const joined = all.filter(Boolean).join(' ')
    if (!joined) continue

    // --- Cabecera: "Constructor: X" (puede venir de celdas separadas) ---
    // OJO: no usar cab.constructor como flag (es Object.prototype.constructor);
    // usamos un flag explícito.
    if (/^constructor\s*:/i.test(joined) && !cabeceraConstructorLeida) {
      const m = joined.match(/^constructor\s*:\s*(.+)$/i)
      if (m) { cab.constructora = m[1].trim().replace(/\.$/, ''); cabeceraConstructorLeida = true }
      continue
    }
    // "Obra :  02603 Hotel Colony" — el código puede estar en la celda siguiente
    if (/^obra\s*:/i.test(joined) && !cab.obra) {
      const m = joined.match(/^obra\s*:\s*(.*)$/i)
      const v = (m ? m[1] : '').trim()
      const cm = v.match(/^(\d{3,6})\s+(.+)$/)
      if (cm) { cab.codigoObra = cm[1]; cab.obra = cm[2].trim() }
      else if (v) cab.obra = v
      continue
    }
    // "Listado de Cantidades : X" → nuevo bloque
    const mList = joined.match(/^listado de cantidades\s*:\s*(.*)$/i)
    if (mList) {
      bloqueActual = mList[1].trim() || `Listado ${bloques.length + 1}`
      ensureBloque(bloqueActual)
      if (!cab.listado) cab.listado = bloqueActual
      continue
    }
    // "Brigada: 001 MIPYME" (celdas: label, código, texto)
    const mBrig = joined.match(/^brigada\s*:\s*(.*)$/i)
    if (mBrig) { brigadaActual = mBrig[1].trim(); continue }
    // "Etapa: 1002 Trabajos preliminares" o "Especialidad : 1002 Estructuras"
    // (las CERTIFICACIONES PRECONS usan "Especialidad", los presupuestos "Etapa")
    const mEtapa = joined.match(/^(?:etapa|especialidad)\s*:\s*(.*)$/i)
    if (mEtapa) { etapaActual = mEtapa[1].trim(); continue }
    // Certificaciones: "Desde : 01/08/2026" / "Hasta : 03/08/2026" → periodo
    const mDesde = joined.match(/^desde\s*:\s*(.+)$/i)
    if (mDesde && !cab.fecha) { cab.fecha = mDesde[1].trim(); continue }
    const mHasta = joined.match(/^hasta\s*:\s*(.+)$/i)
    if (mHasta && !cab.periodo) { cab.periodo = mHasta[1].trim(); continue }

    // --- Totales de control (excluirlos de las filas de datos) ---
    // En PRECONS III los totales SUMAN renglones + suministros:
    //   "Total Etapa o Especialidad:"   → solo renglones (certificables)
    //   "Total del RC / UO:"            → un RC + sus suministros
    //   "Total General:" / "Total General Obra" / "Total de los Listados de
    //   Cantidades :" (certificaciones) → todo (RCs + suministros)
    if (/total\s+(del|de la|de los|general|etapa)/i.test(joined)) {
      const nums = row.filter((c) => typeof c === 'number' && isFinite(c) && Math.abs(c) > 0.001).map(toNum).filter((n) => !isNaN(n))
      const val = nums.length ? Math.max(...nums) : undefined
      if (/total (general obra|de los listados)/i.test(joined)) {
        // total global del archivo (obras: "Total General Obra"; certs: "Total de los Listados de Cantidades :")
        if (/de los listados/i.test(joined)) dialectoCertificacion = true
        totales.totalGeneralObra = val
      } else if (/total general/i.test(joined)) {
        if (val != null) { totales.totalGeneral = (totales.totalGeneral || 0) + val; totalGeneralListados++ }
      } else if (/total del listado/i.test(joined)) {
        if (val != null) { totales.totalListado = (totales.totalListado || 0) + val }
      } else if (/total brigada/i.test(joined)) {
        if (val != null) { totales.totalBrigada = (totales.totalBrigada || 0) + val }
      }
      continue
    }

    // Filas antes de la cabecera RC/UO: no son datos (portada, página, fecha…)
    if (r <= det.headerRow) continue

    // --- Fila de datos: código en col A ---
    const rawCodigo = row[colCodigo]
    if (esCodigoRC(rawCodigo)) {
      // Descripción: la celda puede caer en cualquiera de las cols fusionadas
      let desc = ''
      for (let c = colDesc; c < colUM; c++) { const t = norm(row[c]); if (t) { desc = t; break } }
      if (!desc) desc = norm(row[colDesc])
      const um = norm(row[colUM])
      const cant = toNum(row[colCant])
      const pu = toNum(row[colPU])
      const imp = det.importe !== undefined ? toNum(row[colImp]) : NaN

      // Suministro: la col B trae cualquier identificador NO vacío — código
      // PRECONS de ~10 dígitos (0000001101) o NOMBRE propio ("Floordek17").
      // Los códigos numéricos pierden los ceros a la izquierda al leer Excel:
      // se normalizan a 10 dígitos. Renglón certificable: col B vacía.
      const rawSum = row[colSum]
      const haySuministro = rawSum != null && norm(rawSum) !== ''
      const codigoSum = haySuministro ? normalizarCodigoSuministro(rawSum) : undefined
      if (codigoSum) {
        // Suministro anidado: va al renglón padre pero NO es certificable
        if (!desc || isNaN(cant)) { nIgnoradas++; continue }
        const bloque = ensureBloque(bloqueActual || 'Listado 1')
        bloque.renglones.push({
          codigo: norm(rawCodigo), codigoSuministro: codigoSum, descripcion: cleanDesc(desc),
          um, cantidad: cant, precioUnitario: isNaN(pu) ? 0 : pu,
          importe: isNaN(imp) ? cant * (isNaN(pu) ? 0 : pu) : imp,
          etapa: etapaActual, brigada: brigadaActual, listado: bloqueActual,
        })
      } else {
        // Renglón constructivo certificable
        if (!desc || isNaN(cant) || cant === 0) { nIgnoradas++; continue }
        const bloque = ensureBloque(bloqueActual || 'Listado 1')
        bloque.renglones.push({
          codigo: norm(rawCodigo), descripcion: cleanDesc(desc),
          um, cantidad: cant, precioUnitario: isNaN(pu) ? 0 : pu,
          importe: isNaN(imp) ? cant * (isNaN(pu) ? 0 : pu) : imp,
          etapa: etapaActual, brigada: brigadaActual, listado: bloqueActual,
        })
      }
      continue
    }

    // Filas no vacías no clasificadas
    if (joined) nIgnoradas++
  }

  // Validación de consistencia contra totales del propio archivo.
  // Semántica PRECONS III: "Total General (Obra)" = renglones + suministros.
  const sumaRenglones = bloques.reduce((a, b) => a + b.renglones.filter((r) => !r.codigoSuministro).reduce((x, y) => x + y.importe, 0), 0)
  const sumaSuministros = bloques.reduce((a, b) => a + b.renglones.filter((r) => r.codigoSuministro).reduce((x, y) => x + y.importe, 0), 0)
  const sumaTotal = sumaRenglones + sumaSuministros
  const referencia = totales.totalGeneralObra ?? totales.totalGeneral
  if (referencia != null && Math.abs(sumaTotal - referencia) / Math.max(1, Math.abs(referencia)) > 0.02) {
    advertencias.push(
      `La suma importada (${sumaTotal.toFixed(2)} CUP: ${sumaRenglones.toFixed(2)} de renglones + ${sumaSuministros.toFixed(2)} de suministros) ` +
      `difiere del total de control del archivo (${referencia.toFixed(2)} CUP) en más de 2%. Revise antes de confirmar.`,
    )
  }

  return { cabecera: cab, bloques, totales, nIgnoradas, advertencias, sheetName: best.name, dialectoCertificacion }
}

/* ------------------------------------------------------------------ */
/* Preview para la UI                                                  */
/* ------------------------------------------------------------------ */

export function construirPreview(p: PresupuestoParseado, tipo: TipoDocumento, confianza: number): ImportPreview {
  const renglones = p.bloques.flatMap((b) => b.renglones)
  const etapas = [...new Set(renglones.map((r) => r.etapa).filter(Boolean))]
  const sumaImportes = renglones.filter((r) => !r.codigoSuministro).reduce((a, r) => a + r.importe, 0)
  const suplMatch = p.cabecera.listado?.match(/suplemento\s*(?:registro\s*)?no\.?\s*(\d+)/i)
  return {
    tipoDetectado: tipo,
    confianzaDeteccion: confianza,
    cabecera: p.cabecera,
    suplemento: tipo === 'suplemento' ? {
      numero: suplMatch ? parseInt(suplMatch[1], 10) : 1,
      descripcion: p.cabecera.listado || 'Suplemento',
    } : undefined,
    nRenglones: renglones.filter((r) => !r.codigoSuministro).length,
    nSuministros: renglones.filter((r) => r.codigoSuministro).length,
    etapas,
    totales: { totalGeneral: p.totales.totalGeneral, totalListado: p.totales.totalListado, totalBrigada: p.totales.totalBrigada },
    nIgnoradas: p.nIgnoradas,
    sumaImportes,
    advertencias: p.advertencias,
  }
}

/* ------------------------------------------------------------------ */
/* Tabla resumen NORMATIVA (hoja de conceptos 1-23 del constructor)     */
/* ------------------------------------------------------------------ */

export interface ConceptoFila {
  numero: string
  descripcion: string
  importe: number
}

export interface NormativaParseada {
  constructora?: string
  inversionista?: string
  obra?: string
  objetoObra?: string
  conceptos: ConceptoFila[]
  /** Nº de filas de la tabla que no se pudieron interpretar */
  nIgnoradas: number
  advertencias: string[]
}

/**
 * Detecta si un Excel es una tabla resumen normativa: busca la cabecera
 * "No. | Conceptos | Importe (CUP)" (fuzzy) y filas con nº de concepto
 * tipo "1", "10.4", "4.18.1" seguido de importe numérico.
 */
export function esTablaNormativa(data: ArrayBuffer | Uint8Array): boolean {
  const wb = XLSX.read(data, { type: 'array', cellDates: true })
  for (const name of wb.SheetNames) {
    const rows: unknown[][] = XLSX.utils.sheet_to_json(wb.Sheets[name], {
      header: 1, raw: true, defval: null, blankrows: false,
    })
    for (const row of rows.slice(0, 40)) {
      const hasConceptos = row.some((c) => similarity(norm(c), 'conceptos') >= 0.75)
      const hasImporte = row.some((c) => similarity(norm(c), 'importe') >= 0.7)
      if (hasConceptos && hasImporte) return true
    }
  }
  return false
}

/**
 * Parsea la tabla resumen normativa (conceptos 1-23 con importes CUP).
 * Estructura real (Tabla contrato.xlsx del Hotel Colony):
 *   r9:  No. | Conceptos | (col vacía) | Importe (CUP)
 *   r10: 1  | Materias primas y materiales ( 1.1 + 1.2 ) | | 20042193.44
 *   r11:    | 1.1 | Materiales entregados por el Constructor | | 20042193.44
 * El nº de concepto puede estar en col A o B; el importe es la ÚLTIMA
 * celda numérica de la fila.
 */
export function parseNormativa(data: ArrayBuffer | Uint8Array): NormativaParseada {
  const wb = XLSX.read(data, { type: 'array', cellDates: true })
  // elegir la hoja con más conceptos
  let best: NormativaParseada = { conceptos: [], nIgnoradas: 0, advertencias: [] }
  for (const name of wb.SheetNames) {
    const rows: unknown[][] = XLSX.utils.sheet_to_json(wb.Sheets[name], {
      header: 1, raw: true, defval: null, blankrows: true,
    })
    const out = parseNormativaHoja(rows)
    if (out.conceptos.length > best.conceptos.length) best = out
  }
  if (!best.conceptos.length) {
    throw new Error('No se detectó la tabla de conceptos (No. | Conceptos | Importe). Verifique que sea la hoja resumen.')
  }
  return best
}

function parseNormativaHoja(rows: unknown[][]): NormativaParseada {
  const conceptos: ConceptoFila[] = []
  const out: NormativaParseada = { conceptos, nIgnoradas: 0, advertencias: [] }
  const numRe = /^\d{1,2}(?:\.\d{1,2}){0,2}$/
  let enTabla = false

  for (const row of rows) {
    const cells = row.filter((c) => c != null && String(c).trim() !== '')
    if (!cells.length) continue
    const joined = row.map(norm).filter(Boolean).join(' ')

    // Cabecera de la tabla: "No. | Conceptos | Importe (CUP)"
    if (/^no\.?$/i.test(norm(row[0])) || similarity(norm(row[0]), 'conceptos') >= 0.8) {
      if (row.some((c) => similarity(norm(c), 'conceptos') >= 0.75)) enTabla = true
      continue
    }
    if (!enTabla) {
      // Cabecera del documento: Constructor / Inversionista / Obra / Objetos
      const mC = joined.match(/^constructor\s*:\s*(.+)$/i)
      if (mC) { out.constructora = mC[1].trim().replace(/\.$/, ''); continue }
      const mI = joined.match(/^inversionista\s*:\s*(.+)$/i)
      if (mI) { out.inversionista = mI[1].trim(); continue }
      const mO = joined.match(/^obra\s*:\s*(.+)$/i)
      if (mO) { out.obra = mO[1].trim(); continue }
      const mObj = joined.match(/^objetos de obra\s*:\s*(.+)$/i)
      if (mObj) { out.objetoObra = mObj[1].trim(); continue }
      continue
    }

    // Filas de la tabla: nº de concepto en col A o B + importe al final
    const aRaw = norm(row[0]); const bRaw = norm(row[1])
    let numero = ''; let descCell = -1
    if (numRe.test(aRaw)) { numero = aRaw; descCell = 1 }
    else if (numRe.test(bRaw)) { numero = bRaw; descCell = 2 }
    else { out.nIgnoradas++; continue }

    // Importe: última celda numérica finita de la fila
    let importe = NaN
    for (let i = row.length - 1; i >= 0; i--) {
      const v = row[i]
      if (v == null || String(v).trim() === '') continue
      if (typeof v === 'number' && isFinite(v)) { importe = v; break }
      const n = toNum(v)
      if (!isNaN(n)) { importe = n; break }
      break // primera celda no vacía desde la derecha que no es número
    }
    if (isNaN(importe)) { out.nIgnoradas++; continue }

    // Descripción: primera celda de texto tras el nº (puede estar fusionada)
    let descripcion = ''
    for (let c = descCell; c < row.length; c++) {
      const t = norm(row[c])
      if (t && !/^\d/.test(t)) { descripcion = t; break }
      if (t && /^\d/.test(t) && toNum(row[c]) === importe) break
    }
    conceptos.push({ numero, descripcion: descripcion || `Concepto ${numero}`, importe })
  }
  return out
}
