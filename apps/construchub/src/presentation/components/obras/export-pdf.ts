// ===================================================================
// GENERADOR DE PDF — Reporte de Objeto de Obra (módulo Obras)
// ===================================================================
// PDF construido sobre el kit de diseño compartido (pdf-kit) con
// TODA la información del objeto que gestiona el módulo Obras:
//   - Cabecera de marca + datos de la obra y el objeto (con NITs
//     y entidad inversionista)
//   - Cronograma de ejecución del objeto: inicio, plazo,
//     terminación real y estado del plazo
//   - Valores y suplementos (contrato inicial + 4 suplementos + total)
//   - Resumen financiero en KPIs con % certificado del valor
//     contratado (v1.24.0) y alerta de sobregiro
//   - Certificaciones del objeto (ahora sí se imprimen) con totales
//   - Pie corporativo con paginación
// ===================================================================

import jsPDF from 'jspdf'
import {
  PDF_C, metricasPagina, cabeceraPDF, pieDePagina, tituloSeccion,
  filaKPIs, asegurarEspacio, tablaPDF, finalY, bloqueVacio, nota, formatCUP2,
} from '@/presentation/components/compartidos/pdf-kit'
import { formatFechaUTC as formatDate } from '@/lib/format'

// === Tipos ===
export interface DatosExport {
  objeto: {
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
    constructorNit?: string | null
    entidadInversionistaNombre?: string | null
    entidadInversionistaNit?: string | null
    valorContratoInicial: number | null
    suplemento1: number | null
    suplemento2: number | null
    suplemento3: number | null
    suplemento4: number | null
    valorTotalContratado: number | null
    totalCertificado: number
    pendientePorFacturar: number | null
    totalPagado?: number | null
    totalPendientePago?: number | null
    /** Cronograma registrado en el objeto (v1.20.0). */
    fechaInicio?: string | null
    fechaFin?: string | null
    fechaFinReal?: string | null
    terminada?: boolean
    createdAt?: string | null
  }
  obra: {
    nombre: string
    instalacionHotelera: string
    cadenaHotelera: string
    habitacionesTotales: number
  }
  ejercicioAnio: number | null
  nombreResponsable: string
  certificaciones: Array<{
    fecha: string
    mes: string
    numeroFactura: string | null
    valorCertificado: number
    descuentoMateriales: number
    totalFactura: number
    estado: string
    pagada?: boolean
  }>
}

// === Generador principal ===

export function exportarObjetoPDF(datos: DatosExport) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const { margin, contentW } = metricasPagina(doc)
  let y = 0
  let seccion = 0

  // ============================================================
  // CABECERA DE MARCA
  // ============================================================
  y = cabeceraPDF(doc, {
    titulo: 'Reporte de Objeto de Obra',
    subtitulo: `${datos.obra.nombre} · ${datos.obra.cadenaHotelera}`,
    meta: [
      `Generado: ${new Date().toLocaleDateString('es-CU')}`,
      `Ejercicio: ${datos.ejercicioAnio ?? '—'}`,
      `Responsable: ${datos.nombreResponsable}`,
    ],
  })

  // ============================================================
  // §1 DATOS DE LA OBRA
  // ============================================================
  seccion += 1
  y = tituloSeccion(doc, y, seccion, 'Datos de la obra')

  tablaPDF(doc, {
    startY: y,
    theme: 'plain',
    styles: { fontSize: 8.5, cellPadding: 1.9, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
    headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 8, fontStyle: 'bold', cellPadding: 2 },
    alternateRowStyles: { fillColor: PDF_C.lighter },
    footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
    body: [
      ['Obra', datos.obra.nombre],
      ['Instalación hotelera', datos.obra.instalacionHotelera],
      ['Cadena hotelera', datos.obra.cadenaHotelera],
      ['Habitaciones totales', String(datos.obra.habitacionesTotales)],
      ['Ejercicio contable', String(datos.ejercicioAnio ?? '—')],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', textColor: PDF_C.muted, cellWidth: 55 },
      1: { textColor: PDF_C.text, cellWidth: 125 },
    },
    margin: { left: margin, right: margin },
  })
  y = finalY(doc) + 8

  // ============================================================
  // §2 DATOS DEL OBJETO DE OBRA
  // ============================================================
  seccion += 1
  y = tituloSeccion(doc, y, seccion, 'Datos del objeto de obra')

  const o = datos.objeto
  tablaPDF(doc, {
    startY: y,
    theme: 'plain',
    styles: { fontSize: 8.5, cellPadding: 1.9, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
    headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 8, fontStyle: 'bold', cellPadding: 2 },
    alternateRowStyles: { fillColor: PDF_C.lighter },
    footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
    body: [
      ['Nombre del objeto', o.nombre],
      ['Constructor contratado', o.constructorContratado],
      ['NIT constructor', o.constructorNit ?? '—'],
      ['Número de contrato', o.numeroContrato],
      ['Entidad inversionista', o.entidadInversionistaNombre ?? '—'],
      ['NIT entidad', o.entidadInversionistaNit ?? '—'],
      ...(o.createdAt ? [['Registro del objeto', formatDate(o.createdAt)]] : []),
    ],
    columnStyles: {
      0: { fontStyle: 'bold', textColor: PDF_C.muted, cellWidth: 55 },
      1: { textColor: PDF_C.text, cellWidth: 125 },
    },
    margin: { left: margin, right: margin },
  })
  y = finalY(doc) + 8

  // ============================================================
  // §3 CRONOGRAMA DE EJECUCIÓN DEL OBJETO
  // ============================================================
  if (o.fechaInicio || o.fechaFin || o.fechaFinReal) {
    seccion += 1
    y = asegurarEspacio(doc, y, 45)
    y = tituloSeccion(doc, y, seccion, 'Cronograma de ejecución')

    tablaPDF(doc, {
      startY: y,
      theme: 'plain',
      styles: { fontSize: 8.5, cellPadding: 1.9, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 8, fontStyle: 'bold', cellPadding: 2 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
      body: [
        ['Inicio', o.fechaInicio ? formatDate(o.fechaInicio) : '—'],
        ['Plazo de terminación', o.fechaFin ? formatDate(o.fechaFin) : '—'],
        ['Terminación real', o.fechaFinReal ? formatDate(o.fechaFinReal) : '—'],
        ['Estado', o.terminada ? 'Terminada' : (o.fechaFin ? 'En ejecución' : '—')],
      ],
      columnStyles: {
        0: { fontStyle: 'bold', textColor: PDF_C.muted, cellWidth: 55 },
        1: { textColor: PDF_C.text, cellWidth: 125 },
      },
      margin: { left: margin, right: margin },
    })
    y = finalY(doc) + 8
  }

  // ============================================================
  // §4 VALORES Y SUPLEMENTOS
  // ============================================================
  seccion += 1
  y = asegurarEspacio(doc, y, 55)
  y = tituloSeccion(doc, y, seccion, 'Valores y suplementos (CUP)')

  tablaPDF(doc, {
    startY: y,
    theme: 'plain',
    styles: { fontSize: 8.5, cellPadding: 1.9, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
    headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 8, fontStyle: 'bold', cellPadding: 2 },
    alternateRowStyles: { fillColor: PDF_C.lighter },
    footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
    head: [['Concepto', 'Importe']],
    body: [
      ['Contrato inicial', formatCUP2(o.valorContratoInicial)],
      ['Suplemento 1', formatCUP2(o.suplemento1)],
      ['Suplemento 2', formatCUP2(o.suplemento2)],
      ['Suplemento 3', formatCUP2(o.suplemento3)],
      ['Suplemento 4', formatCUP2(o.suplemento4)],
      [
        { content: 'VALOR TOTAL CONTRATADO', styles: { fontStyle: 'bold', halign: 'right', fillColor: PDF_C.light } },
        { content: formatCUP2(o.valorTotalContratado), styles: { fontStyle: 'bold', textColor: PDF_C.primary, fillColor: PDF_C.light } },
      ],
    ],
    columnStyles: {
      0: { cellWidth: 120 },
      1: { halign: 'right', cellWidth: 60 },
    },
    margin: { left: margin, right: margin },
  })
  y = finalY(doc) + 8

  // ============================================================
  // §5 RESUMEN FINANCIERO (KPIs + % certificado + alerta sobregiro)
  // ============================================================
  seccion += 1
  y = asegurarEspacio(doc, y, 55)
  y = tituloSeccion(doc, y, seccion, 'Resumen financiero')

  const pendiente = o.pendientePorFacturar
  const sobregirado = pendiente !== null && pendiente < 0

  const pctCertificado = o.valorTotalContratado && o.valorTotalContratado > 0
    ? (o.totalCertificado / o.valorTotalContratado) * 100
    : null
  const colorPct = pctCertificado === null
    ? PDF_C.muted
    : pctCertificado > 100
      ? PDF_C.red
      : Math.abs(pctCertificado - 100) < 0.01
        ? PDF_C.accent
        : PDF_C.green

  y = filaKPIs(doc, y, [
    { label: 'Total Contratado', value: formatCUP2(o.valorTotalContratado), color: PDF_C.primary },
    {
      label: 'Total Certificado',
      value: formatCUP2(o.totalCertificado),
      color: colorPct,
      sub: pctCertificado !== null ? `${pctCertificado.toFixed(1)}% del valor contratado` : 'sin valor contratado',
    },
    {
      label: 'Pendiente Facturar',
      value: formatCUP2(pendiente),
      color: sobregirado ? PDF_C.red : PDF_C.blue,
      sub: sobregirado ? 'SOBREGIRADO' : 'en presupuesto',
    },
    ...(o.totalPagado !== undefined && o.totalPagado !== null
      ? [{ label: 'Total Pagado', value: formatCUP2(o.totalPagado), color: PDF_C.green as [number, number, number] }]
      : []),
  ])

  y = nota(doc, y, 'Pendiente por facturar = valor total contratado − total certificado.')

  if (sobregirado) {
    // Alerta destacada de sobregiro
    doc.setFillColor(...PDF_C.red)
    doc.roundedRect(margin, y - 1, 2.2, 6, 0.6, 0.6, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(...PDF_C.red)
    const lineas = doc.splitTextToSize(
      `SOBREGIRO: las certificaciones superan el valor total contratado en ${formatCUP2(Math.abs(pendiente ?? 0))}.`,
      contentW - 6,
    )
    doc.text(lineas, margin + 5, y + 3.5)
    y += lineas.length * 4 + 5
  }

  // ============================================================
  // §6 CERTIFICACIONES DEL OBJETO
  // ============================================================
  seccion += 1
  if (datos.certificaciones.length > 0) {
    y = asegurarEspacio(doc, y, 60)
    y = tituloSeccion(doc, y, seccion, `Certificaciones de obra (${datos.certificaciones.length})`)

    const totalValor = datos.certificaciones.reduce((s, c) => s + c.valorCertificado, 0)
    const totalDesc = datos.certificaciones.reduce((s, c) => s + c.descuentoMateriales, 0)
    const totalFact = datos.certificaciones.reduce((s, c) => s + c.totalFactura, 0)

    tablaPDF(doc, {
      startY: y,
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 1.6, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 7.5 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
      head: [['Fecha', 'Mes', 'Factura', 'Valor cert.', 'Desc. mat.', 'Total fact.', 'Estado']],
      body: [
        ...datos.certificaciones.map((c) => [
          formatDate(c.fecha),
          c.mes,
          c.numeroFactura ?? '—',
          formatCUP2(c.valorCertificado),
          formatCUP2(c.descuentoMateriales),
          formatCUP2(c.totalFactura),
          c.pagada === undefined ? c.estado : (c.pagada ? 'Pagada' : 'Pendiente'),
        ]),
        [
          { content: 'TOTALES', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fillColor: PDF_C.light } },
          { content: formatCUP2(totalValor), styles: { halign: 'right', fontStyle: 'bold', fillColor: PDF_C.light } },
          { content: formatCUP2(totalDesc), styles: { halign: 'right', fontStyle: 'bold', fillColor: PDF_C.light } },
          { content: formatCUP2(totalFact), styles: { halign: 'right', fontStyle: 'bold', fillColor: PDF_C.light } },
          { content: '', styles: { fillColor: PDF_C.light } },
        ],
      ],
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right', fontStyle: 'bold', textColor: PDF_C.primary },
      },
      margin: { left: margin, right: margin },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 6) {
          data.cell.styles.textColor = String(data.cell.text) === 'Pagada' ? PDF_C.green : PDF_C.amber
        }
      },
    })
    y = finalY(doc) + 6
  } else {
    y = asegurarEspacio(doc, y, 24)
    y = tituloSeccion(doc, y, seccion, 'Certificaciones de obra')
    y = bloqueVacio(doc, y, 'No hay certificaciones registradas para este objeto de obra.')
  }

  // ============================================================
  // PIE CORPORATIVO
  // ============================================================
  pieDePagina(doc, {
    informe: 'Reporte de Objeto de Obra',
    detalle: datos.ejercicioAnio ? `Ejercicio ${datos.ejercicioAnio}` : undefined,
  })

  // ============================================================
  // GUARDAR
  // ============================================================
  const nombreArchivo = `ConstrucHub_${datos.objeto.nombre.replace(/\s+/g, '_')}_${datos.ejercicioAnio ?? ''}.pdf`
  doc.save(nombreArchivo)
}
