// ===================================================================
// KIT DE DISEÑO PDF — Sistema visual compartido (v1.25.0 · v1.36.0)
// ===================================================================
// Normaliza la identidad visual de TODAS las exportaciones PDF de
// ConstrucHub: cabecera de marca con el LOGO OFICINA ISLA, numeración
// de secciones, tarjetas KPI con auto-ajuste de texto, gráfico de
// barras vectorial, estilos de tabla homologados, estados vacíos
// elegantes y pie de página con paginación en todas las hojas.
//
// Sin dependencias de React ni de BD: idéntico en web y desktop.
// Los formateadores provienen de lib/format (es-CU).
// ===================================================================

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  formatCUP as fmtCUP,
  formatNumero,
  formatPorcentaje,
} from '../../../lib/format'
import { LOGO_OFICINA_ISLA } from './logo-marca'

// === Paleta corporativa (RGB) ===
export type RGB = [number, number, number]

export const PDF_C = {
  primary: [124, 58, 237] as RGB,   // violeta marca
  primaryDark: [91, 33, 182] as RGB,
  accent: [6, 182, 212] as RGB,     // cian
  dark: [15, 23, 42] as RGB,        // slate-900
  text: [51, 65, 85] as RGB,        // slate-700
  muted: [100, 116, 139] as RGB,    // slate-500
  soft: [148, 163, 184] as RGB,     // slate-400
  light: [241, 245, 249] as RGB,    // slate-100
  lighter: [248, 250, 252] as RGB,  // slate-50
  line: [226, 232, 240] as RGB,     // slate-200
  white: [255, 255, 255] as RGB,
  green: [34, 197, 94] as RGB,
  emerald: [16, 185, 129] as RGB,
  red: [239, 68, 68] as RGB,
  amber: [245, 158, 11] as RGB,
  blue: [59, 130, 246] as RGB,
}

// === Métricas de página ===
export const MARGEN = 15

export function metricasPagina(doc: jsPDF) {
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  return { pageW, pageH, margin: MARGEN, contentW: pageW - MARGEN * 2 }
}

// === Formateadores de negocio ===

/** Moneda según la moneda del documento (CUP por defecto, USD si aplica). */
export function formatMoneda(n: number | null | undefined, moneda?: string | null): string {
  if (n === null || n === undefined) return '—'
  const sufijo = moneda === 'USD' ? ' USD' : ' CUP'
  return formatNumero(n) + sufijo
}

/** CUP con 2 decimales (atalias de lib/format). */
export function formatCUP2(n: number | null | undefined): string {
  return fmtCUP(n)
}

/** Importe SIN sufijo de moneda para tablas densas (la moneda va en
 *  el encabezado de la tabla o en una nota). Ej: "1,234.50". */
export function formatImporte(n: number | null | undefined): string {
  return formatNumero(n)
}

/** Compacto para ejes y celdas estrechas: 1.2M / 350k / 8. */
export function formatCompacto(n: number): string {
  if (n === 0) return '—'
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(0)}k`
  return formatNumero(n)
}

/** "Agosto 2026" -> "ago" (etiqueta corta de mes para ejes). */
export function mesCorto(mes: string): string {
  return mes.replace(/\s+\d{4}$/, '').slice(0, 3).toLowerCase()
}

export { formatPorcentaje }

/** Última coordenada Y de la tabla autoTable recién dibujada. */
export function finalY(doc: jsPDF): number {
  // @ts-expect-error - autoTable adjunta lastAutoTable al doc
  return doc.lastAutoTable.finalY as number
}

// === Salto de página controlado ===

/**
 * Garantiza `necesario` mm de espacio vertical. Si no caben, agrega
 * página y devuelve la Y inicial de la nueva hoja.
 */
export function asegurarEspacio(doc: jsPDF, y: number, necesario: number, top = MARGEN + 6): number {
  const { pageH } = metricasPagina(doc)
  if (y + necesario > pageH - 18) {
    doc.addPage()
    return top
  }
  return y
}

// === Texto con auto-reducción (no desborda su caja) ===

function textoAjustado(doc: jsPDF, texto: string, x: number, y: number, anchoMax: number, fontSize: number): void {
  let size = fontSize
  doc.setFontSize(size)
  while (doc.getTextWidth(texto) > anchoMax && size > 4.5) {
    size -= 0.5
    doc.setFontSize(size)
  }
  doc.text(texto, x, y)
}

// === CABECERA DE MARCA ===

export interface OpcionesCabecera {
  /** Título del reporte: "Informe de Objeto de Obra". */
  titulo: string
  /** Subtítulo: "Ejercicio 2026 · 8 objetos". */
  subtitulo: string
  /** Metadatos alineados a la derecha (máx 2-3 líneas cortas). */
  meta?: string[]
  /** Alto de la banda oscura; 40 por defecto. */
  alto?: number
  /** Etiqueta confidencial (informe del Dueño) — badge ámbar abajo a la derecha. */
  confidencial?: boolean
}

/**
 * Dibuja la cabecera corporativa: banda oscura, LOGO OFICINA ISLA
 * sobre chip blanco, marca, título del reporte, subtítulo y
 * metadatos. El título y el subtítulo quedan SIEMPRE dentro de la
 * banda oscura. Devuelve la Y donde puede empezar el contenido.
 */
export function cabeceraPDF(doc: jsPDF, opts: OpcionesCabecera): number {
  const { pageW } = metricasPagina(doc)
  const alto = opts.alto ?? 40

  // Banda oscura
  doc.setFillColor(...PDF_C.dark)
  doc.rect(0, 0, pageW, alto, 'F')
  // Franjas de acento
  doc.setFillColor(...PDF_C.accent)
  doc.rect(0, alto, pageW, 1.6, 'F')
  doc.setFillColor(...PDF_C.primary)
  doc.rect(0, alto + 1.6, pageW, 0.7, 'F')

  // Logo de la Oficina Isla en chip blanco (v1.36.0)
  const mx = MARGEN
  const my = 9
  const ms = 15
  doc.setFillColor(...PDF_C.white)
  doc.roundedRect(mx - 1.2, my - 1.2, ms + 2.4, ms + 2.4, 2.2, 2.2, 'F')
  let marcaX = mx + ms + 5.2
  try {
    doc.addImage(LOGO_OFICINA_ISLA, 'JPEG', mx, my, ms, ms)
  } catch {
    // Salvaguarda: monograma CH si el entorno no puede embeber la imagen
    doc.setFillColor(...PDF_C.accent)
    doc.roundedRect(mx, my, ms, ms, 2.5, 2.5, 'F')
    doc.setTextColor(...PDF_C.dark)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.text('CH', mx + ms / 2, my + ms / 2 + 1.8, { align: 'center' })
    marcaX = mx + ms + 4
  }

  // Marca
  doc.setTextColor(...PDF_C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text('ConstrucHub', marcaX, my + 6.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.5)
  doc.setTextColor(...PDF_C.accent)
  doc.text('GESTIÓN DE CONSTRUCCIÓN', marcaX, my + 10.5)

  // Título del reporte (izquierda, bajo la marca, DENTRO de la banda)
  doc.setTextColor(...PDF_C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  textoAjustado(doc, opts.titulo, MARGEN, my + ms + 8, pageW - MARGEN * 2 - 55, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...PDF_C.soft)
  textoAjustado(doc, opts.subtitulo, MARGEN, my + ms + 13, pageW - MARGEN * 2 - 55, 8.5)

  // Metadatos a la derecha (dentro de la banda, alineados arriba)
  const meta = opts.meta ?? []
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  meta.forEach((linea, i) => {
    doc.setTextColor(...PDF_C.soft)
    doc.text(linea, pageW - MARGEN, 8 + i * 4.2, { align: 'right' })
  })

  // Badge confidencial (abajo a la derecha de la banda)
  if (opts.confidencial) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    const textoConf = 'CONFIDENCIAL · SOLO DUENO'
    const wConf = doc.getTextWidth(textoConf) + 7
    doc.setFillColor(...PDF_C.amber)
    doc.roundedRect(pageW - MARGEN - wConf, alto - 8.5, wConf, 6, 1.2, 1.2, 'F')
    doc.setTextColor(...PDF_C.dark)
    doc.text(textoConf, pageW - MARGEN - wConf / 2, alto - 4.5, { align: 'center' })
  }

  return alto + 6
}

// === PIE DE PÁGINA (todas las hojas) ===

export interface OpcionesPie {
  /** Nombre del informe para la firma del pie. */
  informe: string
  /** Texto extra: "Ejercicio 2026". */
  detalle?: string
  /** Marca CONFIDENCIAL centrada (informe del Dueño). */
  confidencial?: boolean
}

/** Estampa el pie corporativo en TODAS las páginas del documento. */
export function pieDePagina(doc: jsPDF, opts: OpcionesPie): void {
  const { pageW, pageH, margin } = metricasPagina(doc)
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setDrawColor(...PDF_C.line)
    doc.setLineWidth(0.3)
    doc.line(margin, pageH - 11, pageW - margin, pageH - 11)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...PDF_C.muted)
    doc.text(
      `ConstrucHub · ${opts.informe}${opts.detalle ? ` · ${opts.detalle}` : ''}`,
      margin,
      pageH - 6.5,
    )
    if (opts.confidencial) {
      doc.setTextColor(...PDF_C.amber)
      doc.setFont('helvetica', 'bold')
      doc.text('CONFIDENCIAL', pageW / 2, pageH - 6.5, { align: 'center' })
    }
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...PDF_C.muted)
    doc.text(`Página ${i} de ${pageCount}`, pageW - margin, pageH - 6.5, { align: 'right' })
  }
}

// === TÍTULO DE SECCIÓN NUMERADO ===

/**
 * Encabezado de sección: barra violeta + "N. Título" + regla al
 * margen derecho. Devuelve la Y de arranque del contenido.
 */
export function tituloSeccion(doc: jsPDF, y: number, numero: number, titulo: string, color: RGB = PDF_C.primary): number {
  const { pageW, margin } = metricasPagina(doc)
  doc.setFillColor(...color)
  doc.roundedRect(margin, y - 4.2, 1.8, 6.4, 0.6, 0.6, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11.5)
  doc.setTextColor(...PDF_C.dark)
  const texto = `${numero}. ${titulo}`
  doc.text(texto, margin + 5, y)
  const textoW = doc.getTextWidth(texto)
  doc.setDrawColor(...PDF_C.line)
  doc.setLineWidth(0.4)
  doc.line(margin + 5 + textoW + 3, y - 1.2, pageW - margin, y - 1.2)
  return y + 6
}

// === TARJETAS KPI ===

export interface KPI {
  label: string
  value: string
  color?: RGB
  sub?: string
}

/**
 * Fila de N tarjetas KPI (fondo claro, barra superior de color,
 * etiqueta, valor auto-ajustado y subtexto). Devuelve la Y tras la
 * fila.
 */
export function filaKPIs(doc: jsPDF, y: number, kpis: KPI[], boxH = 21, gap = 2.5): number {
  const { margin, contentW } = metricasPagina(doc)
  const n = Math.max(kpis.length, 1)
  const boxW = (contentW - gap * (n - 1)) / n

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (boxW + gap)
    const color = kpi.color ?? PDF_C.primary
    // Fondo
    doc.setFillColor(...PDF_C.lighter)
    doc.setDrawColor(...PDF_C.line)
    doc.setLineWidth(0.2)
    doc.roundedRect(x, y, boxW, boxH, 1.8, 1.8, 'FD')
    // Barra superior de color
    doc.setFillColor(...color)
    doc.roundedRect(x, y, boxW, 1.4, 0.7, 0.7, 'F')
    // Etiqueta
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6)
    doc.setTextColor(...PDF_C.muted)
    textoAjustado(doc, kpi.label.toUpperCase(), x + 3, y + 6.5, boxW - 6, 6)
    // Valor
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...color)
    textoAjustado(doc, kpi.value, x + 3, y + 12, boxW - 6, 9.5)
    // Subtexto
    if (kpi.sub) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6)
      doc.setTextColor(...PDF_C.muted)
      textoAjustado(doc, kpi.sub, x + 3, y + 17, boxW - 6, 6)
    }
  })
  return y + boxH + 4
}

// === GRÁFICO DE BARRAS VECTORIAL ===

export interface SerieBarra {
  etiqueta: string
  valor: number
}

/**
 * Gráfico de barras minimalista: N barras (serie principal + serie
 * secundaria opcional, p. ej. certificado/pagado) con rejilla
 * horizontal suave, etiquetas compactas en el eje Y y la etiqueta
 * del mes debajo de cada barra. Devuelve la Y tras el gráfico.
 */
export function graficoBarras(
  doc: jsPDF,
  x: number,
  y: number,
  ancho: number,
  alto: number,
  datos: SerieBarra[],
  color: RGB = PDF_C.primary,
  valorFormato: (n: number) => string = formatCompacto,
  datos2?: SerieBarra[],
  color2: RGB = PDF_C.green,
): number {
  const valores = datos.map((d) => d.valor)
  const valores2 = datos2?.map((d) => d.valor) ?? []
  const max = Math.max(...valores, ...valores2, 1)
  const n = datos.length
  const etiquetaH = 5
  const zonaBarras = alto - etiquetaH
  const pasoBarra = ancho / n
  const doble = !!datos2 && datos2.length === n
  const barraW = doble
    ? Math.max((pasoBarra - 1.6) / 2, 1.2)
    : Math.max(Math.min(pasoBarra - 1.2, 8), 2)

  // Rejilla horizontal (4 divisiones) + etiquetas del eje
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(5.5)
  for (let g = 0; g <= 4; g++) {
    const gy = y + zonaBarras - (zonaBarras * g) / 4
    const gv = (max * g) / 4
    doc.setDrawColor(...PDF_C.line)
    doc.setLineWidth(0.15)
    doc.line(x, gy, x + ancho, gy)
    doc.setTextColor(...PDF_C.soft)
    doc.text(valorFormato(gv), x - 1.5, gy + 1.6, { align: 'right' })
  }

  // Barras
  datos.forEach((d, i) => {
    const cx = x + i * pasoBarra + pasoBarra / 2
    if (doble) {
      const h2 = ((valores2[i] ?? 0) / max) * zonaBarras
      if (h2 > 0) {
        doc.setFillColor(...color2)
        doc.roundedRect(cx - barraW - 0.4, y + zonaBarras - h2, barraW, h2, 0.5, 0.5, 'F')
      }
      const h = (d.valor / max) * zonaBarras
      if (h > 0) {
        doc.setFillColor(...color)
        doc.roundedRect(cx + 0.4, y + zonaBarras - h, barraW, h, 0.5, 0.5, 'F')
      }
    } else {
      const h = (d.valor / max) * zonaBarras
      if (d.valor > 0) {
        doc.setFillColor(...color)
        doc.roundedRect(cx - barraW / 2, y + zonaBarras - h, barraW, h, 0.6, 0.6, 'F')
      }
    }
    // Etiqueta del mes
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(5.5)
    doc.setTextColor(...PDF_C.muted)
    doc.text(d.etiqueta, cx, y + alto - 1, { align: 'center' })
  })

  // Valor máximo anotado sobre su barra (o dentro si no hay espacio)
  if (n > 0) {
    const idxMax = valores.indexOf(Math.max(...valores))
    if (valores[idxMax] > 0) {
      const hMax = (valores[idxMax] / max) * zonaBarras
      const xEtiqueta = x + idxMax * pasoBarra + pasoBarra / 2 + (doble ? barraW / 2 + 0.4 : 0)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(5.5)
      const textoMax = valorFormato(valores[idxMax])
      if (hMax <= zonaBarras - 4) {
        // Espacio sobre la barra
        doc.setTextColor(...color)
        doc.text(textoMax, xEtiqueta, y + zonaBarras - hMax - 1.2, { align: 'center' })
      } else if (hMax >= 6) {
        // Dentro de la barra (blanco)
        doc.setTextColor(...PDF_C.white)
        doc.text(textoMax, xEtiqueta, y + zonaBarras - hMax + 3.5, { align: 'center' })
      }
    }
  }

  return y + alto + 2
}

// === LEYENDA DE GRÁFICO ===

/** Leyenda horizontal con N muestras de color. Devuelve la Y siguiente. */
export function leyenda(doc: jsPDF, x: number, y: number, items: Array<{ etiqueta: string; color: RGB }>): number {
  let lx = x
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.5)
  items.forEach((item) => {
    doc.setFillColor(...item.color)
    doc.roundedRect(lx, y - 2.4, 3, 3, 0.6, 0.6, 'F')
    doc.setTextColor(...PDF_C.muted)
    doc.text(item.etiqueta, lx + 4.2, y)
    lx += 4.2 + doc.getTextWidth(item.etiqueta) + 5
  })
  return y + 4
}

// === ESTILOS DE TABLA HOMOLOGADOS ===

/** Tipo de opciones de autoTable sin depender de nombres exportados. */
export type OpcionesTablaPDF = NonNullable<Parameters<typeof autoTable>[1]>

/** Tipo de columnStyles de autoTable (índice numérico). */
export type ColumnasTablaPDF = NonNullable<OpcionesTablaPDF['columnStyles']>

const PRESET_TABLA: OpcionesTablaPDF = {
  theme: 'striped',
  styles: {
    fontSize: 8,
    cellPadding: 1.8,
    textColor: PDF_C.text,
    lineColor: PDF_C.line,
    lineWidth: 0.15,
  },
  headStyles: {
    fillColor: PDF_C.primary,
    textColor: PDF_C.white,
    fontSize: 8,
    fontStyle: 'bold',
    cellPadding: 2,
  },
  alternateRowStyles: { fillColor: PDF_C.lighter },
  footStyles: {
    fillColor: PDF_C.light,
    textColor: PDF_C.dark,
    fontStyle: 'bold',
    cellPadding: 2,
  },
  margin: { left: MARGEN, right: MARGEN },
}

/** Ejecuta autoTable con el preset corporativo (overrides opcionales). */
export function tablaPDF(doc: jsPDF, opciones: OpcionesTablaPDF): void {
  autoTable(doc, { ...PRESET_TABLA, ...opciones })
}

// === ESTADO VACÍO ELEGANTE ===

/** Bloque punteado para secciones sin datos. Devuelve la Y siguiente. */
export function bloqueVacio(doc: jsPDF, y: number, mensaje: string): number {
  const { margin, contentW } = metricasPagina(doc)
  doc.setDrawColor(...PDF_C.soft)
  doc.setLineWidth(0.3)
  doc.setLineDashPattern([1.2, 1.2], 0)
  doc.setFillColor(...PDF_C.lighter)
  doc.roundedRect(margin, y, contentW, 12, 2, 2, 'FD')
  doc.setLineDashPattern([], 0)
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(8.5)
  doc.setTextColor(...PDF_C.muted)
  doc.text(mensaje, margin + contentW / 2, y + 7.2, { align: 'center' })
  return y + 18
}

// === NOTA AL PIE DE SECCIÓN ===

/** Nota explicativa pequeña bajo una tabla o gráfico. */
export function nota(doc: jsPDF, y: number, texto: string): number {
  const { margin } = metricasPagina(doc)
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7)
  doc.setTextColor(...PDF_C.muted)
  const lineas = doc.splitTextToSize(texto, metricasPagina(doc).contentW)
  doc.text(lineas, margin, y)
  return y + lineas.length * 3.2 + 2
}
