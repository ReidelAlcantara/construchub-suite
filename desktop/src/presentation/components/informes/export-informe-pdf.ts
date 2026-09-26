// ===================================================================
// GENERADOR DE PDF — Informe completo de Objeto de Obra
// ===================================================================
// Genera un PDF profesional con:
//   - Portada con título y datos principales
//   - Datos generales (obra, constructor, entidad inversionista, NITs)
//   - Cronograma de ejecución: plazo, estado según la modalidad de
//     conteo y avance (v1.20.0 · v1.21.0)
//   - Informe de Ejecución de Inversiones: el último elaborado,
//     con actores, cronograma (plan 100% / real %) y redacción
//     (v1.23.0)
//   - Resumen financiero (4 KPIs con cajas destacadas)
//   - Tabla de certificaciones del ejercicio
//   - Resumen de almacén vinculado
//   - Alertas (sobregiro, pendientes de pago, cronograma)
//   - Pie con fecha de emisión y paginación
// ===================================================================

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { InformeObjetoData } from '@/presentation/viewmodels/informes.viewmodel'
import { formatFechaUTC as formatDate } from '@/lib/format'

// === Colores corporativos (RGB) ===
type RGB = [number, number, number]
const C = {
  primary: [124, 58, 237] as RGB,    // violeta
  accent: [6, 182, 212] as RGB,      // cian
  dark: [15, 23, 42] as RGB,         // casi negro
  text: [51, 65, 85] as RGB,         // slate-700
  muted: [100, 116, 139] as RGB,    // slate-500
  light: [241, 245, 249] as RGB,    // slate-100
  white: [255, 255, 255] as RGB,
  green: [34, 197, 94] as RGB,
  red: [239, 68, 68] as RGB,
  blue: [59, 130, 246] as RGB,
  amber: [245, 158, 11] as RGB,
}

// === Helpers ===
function formatCUP(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}


export async function exportarInformeObjetoPDF(
  informe: InformeObjetoData,
  opts: { esAdmin?: boolean } = {},
): Promise<void> {
  const { objeto, cronograma, cronogramaModalidad, ultimoInformeEjecucion, finanzas, certificaciones, almacen, adjuntos, alertas } = informe
  const { esAdmin = false } = opts

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth() // 210mm
  const pageH = doc.internal.pageSize.getHeight() // 297mm
  const margin = 15
  const contentW = pageW - margin * 2 // 180mm
  let y = 0

  // ============================================================
  // PORTADA / HEADER
  // ============================================================
  // Banda superior con color primario
  doc.setFillColor(...C.primary)
  doc.rect(0, 0, pageW, 38, 'F')

  // Banda accent delgada
  doc.setFillColor(...C.accent)
  doc.rect(0, 38, pageW, 2, 'F')

  // Título principal
  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.text('Informe de Objeto de Obra', margin, 18)

  // Subtítulo
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.text(`Ejercicio ${objeto.ejercicio.anio} · ${objeto.ejercicio.nombre}`, margin, 26)

  // Fecha de emisión (esquina derecha)
  doc.setFontSize(9)
  doc.text(`Emitido: ${formatDate(new Date())}`, pageW - margin, 18, { align: 'right' })
  doc.text(`Por: ${objeto.usuario.nombre}`, pageW - margin, 26, { align: 'right' })

  y = 50

  // ============================================================
  // SECCIÓN 1: DATOS GENERALES
  // ============================================================
  doc.setTextColor(...C.dark)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text('Datos generales', margin, y)
  y += 2
  doc.setDrawColor(...C.primary)
  doc.setLineWidth(0.5)
  doc.line(margin, y, pageW - margin, y)
  y += 6

  // Tabla de datos generales (2 columnas)
  autoTable(doc, {
    startY: y,
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 2 },
    body: [
      ['Objeto de obra', objeto.nombre, 'Obra', objeto.obra.nombre],
      ['Constructor', objeto.constructorContratado, 'NIT constructor', objeto.constructorNit ?? '—'],
      ['Entidad inversionista', objeto.entidadInversionistaNombre ?? '—', 'NIT entidad', objeto.entidadInversionistaNit ?? '—'],
      ['Número de contrato', objeto.numeroContrato, 'Responsable', objeto.usuario.nombre],
      ['Instalación hotelera', objeto.obra.instalacionHotelera, 'Cadena hotelera', objeto.obra.cadenaHotelera],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', textColor: C.muted, cellWidth: 35 },
      1: { textColor: C.text, cellWidth: 55 },
      2: { fontStyle: 'bold', textColor: C.muted, cellWidth: 35 },
      3: { textColor: C.text, cellWidth: 55 },
    },
    margin: { left: margin, right: margin },
  })

  // @ts-expect-error - autoTable añade lastAutoTable al doc
  y = doc.lastAutoTable.finalY + 10

  // ============================================================
  // SECCIÓN 1.5: CRONOGRAMA DE EJECUCIÓN (v1.20.0 · v1.21.0)
  // ============================================================
  if (cronograma) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...C.dark)
    doc.text('Cronograma de ejecución', margin, y)
    y += 2
    doc.setDrawColor(...C.primary)
    doc.setLineWidth(0.5)
    doc.line(margin, y, pageW - margin, y)
    y += 6

    const progreso = cronograma.progreso
    autoTable(doc, {
      startY: y,
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 2 },
      body: [
        [
          'Inicio',
          objeto.fechaInicio ? formatDate(objeto.fechaInicio) : '—',
          'Plazo de terminación',
          objeto.fechaFin ? formatDate(objeto.fechaFin) : '—',
        ],
        [
          'Terminación real',
          objeto.fechaFinReal ? formatDate(objeto.fechaFinReal) : '—',
          'Avance del plazo',
          progreso != null
            ? `${Math.round(progreso * 100)}% (${cronogramaModalidad?.unidadPlural ?? 'días del plazo'})`
            : '—',
        ],
        ['Estado', cronograma.etiqueta, 'Sujeto', 'Objeto de obra'],
        // v1.21.0: transparencia del cálculo — cómo se contaron los días.
        [
          'Conteo de días',
          cronogramaModalidad?.etiqueta ?? 'Sábados hábiles',
          'Regla',
          cronogramaModalidad?.descripcion ?? 'Solo domingos y feriados descansan',
        ],
      ],
      columnStyles: {
        0: { fontStyle: 'bold', textColor: C.muted, cellWidth: 35 },
        1: { textColor: C.text, cellWidth: 55 },
        2: { fontStyle: 'bold', textColor: C.muted, cellWidth: 35 },
        3: { textColor: C.text, cellWidth: 55 },
      },
      margin: { left: margin, right: margin },
    })

    // @ts-expect-error - autoTable añade lastAutoTable al doc
    y = doc.lastAutoTable.finalY + 4

    // Descripción del estado (en gris, puede ocupar varias líneas)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...C.muted)
    const lineasDescripcion = doc.splitTextToSize(
      cronograma.descripcion,
      contentW,
    )
    doc.text(lineasDescripcion, margin, y)
    y += lineasDescripcion.length * 4 + 6
  }

  // ============================================================
  // SECCIÓN 1.6: INFORME DE EJECUCIÓN DE INVERSIONES (v1.23.0)
  // ============================================================
  if (ultimoInformeEjecucion) {
    const inf = ultimoInformeEjecucion

    // Control de salto de página: la sección necesita ~60mm.
    if (y > pageH - 80) {
      doc.addPage()
      y = margin + 4
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...C.dark)
    doc.text('Informe de Ejecución de Inversiones', margin, y)
    y += 2
    doc.setDrawColor(...C.accent)
    doc.setLineWidth(0.5)
    doc.line(margin, y, pageW - margin, y)
    y += 6

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    doc.text(
      `Último informe elaborado: ${formatDate(inf.fecha)}${inf.elaboradoPor ? ` · por ${inf.elaboradoPor}` : ''}`,
      margin,
      y,
    )
    y += 6

    autoTable(doc, {
      startY: y,
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 2 },
      body: [
        ['Inversionista', inf.inversionista ?? '—', 'Operador', inf.operador ?? '—'],
        ['Objeto de obra', inf.nombreObjeto, 'Ejecutor', inf.ejecutor ?? '—'],
      ],
      columnStyles: {
        0: { fontStyle: 'bold', textColor: C.muted, cellWidth: 30 },
        1: { textColor: C.text, cellWidth: 60 },
        2: { fontStyle: 'bold', textColor: C.muted, cellWidth: 25 },
        3: { textColor: C.text, cellWidth: 65 },
      },
      margin: { left: margin, right: margin },
    })

    // @ts-expect-error - autoTable añade lastAutoTable al doc
    y = doc.lastAutoTable.finalY + 4

    // Cronograma del informe (si procede).
    if (inf.cronogramaInicio || inf.cronogramaFin) {
      autoTable(doc, {
        startY: y,
        theme: 'plain',
        styles: { fontSize: 9, cellPadding: 2 },
        head: [['Inicio', 'Terminación', 'Plan (100%)', 'Real', 'Situación']],
        headStyles: { fillColor: C.light, textColor: C.muted, fontStyle: 'bold', fontSize: 8 },
        body: [
          [
            inf.cronogramaInicio ? formatDate(inf.cronogramaInicio) : '—',
            inf.cronogramaFin ? formatDate(inf.cronogramaFin) : '—',
            inf.cronogramaDiasTotales !== null ? `${inf.cronogramaDiasTotales} días` : '—',
            inf.cronogramaDiasTranscurridos !== null
              ? `${inf.cronogramaDiasTranscurridos} días (${inf.cronogramaPorcientoReal ?? '—'}%)`
              : '—',
            inf.cronogramaSituacion ?? '—',
          ],
        ],
        columnStyles: {
          0: { textColor: C.text, cellWidth: 32 },
          1: { textColor: C.text, cellWidth: 32 },
          2: { textColor: C.text, cellWidth: 30 },
          3: { textColor: C.text, cellWidth: 38 },
          4: { textColor: C.text, cellWidth: 48 },
        },
        margin: { left: margin, right: margin },
      })

      // @ts-expect-error - autoTable añade lastAutoTable al doc
      y = doc.lastAutoTable.finalY + 4
    }

    // Redacción del informe (bloques multilínea).
    const bloques: Array<{ titulo: string; texto: string }> = [
      { titulo: 'Estado de la Inversión', texto: inf.estadoInversion },
      { titulo: 'Estado de Suministros', texto: inf.estadoSuministros },
      { titulo: 'Afectaciones', texto: inf.afectaciones || 'Sin afectaciones reportadas.' },
    ]
    for (const bloque of bloques) {
      if (y > pageH - 40) {
        doc.addPage()
        y = margin + 4
      }
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.setTextColor(...C.muted)
      doc.text(bloque.titulo, margin, y)
      y += 5
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...C.text)
      const lineas = doc.splitTextToSize(bloque.texto, contentW)
      doc.text(lineas, margin, y)
      y += lineas.length * 4 + 4
    }
  }

  // ============================================================
  // SECCIÓN 2: RESUMEN FINANCIERO (4 KPIs en cajas)
  // ============================================================
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...C.dark)
  doc.text('Resumen financiero', margin, y)
  y += 2
  doc.setDrawColor(...C.primary)
  doc.line(margin, y, pageW - margin, y)
  y += 6

  // 4 cajas de KPIs
  const boxW = (contentW - 6) / 4 // 4 cajas con 2mm de gap
  const boxH = 22

  const kpis = [
    { label: 'Total Contratado', value: formatCUP(finanzas.valorTotalContratado), color: C.primary },
    { label: 'Total Certificado', value: formatCUP(finanzas.totalCertificado), color: C.accent, sub: `${finanzas.porcentajeEjecucion.toFixed(1)}% ejecutado` },
    { label: 'Pendiente Fact.', value: formatCUP(finanzas.pendientePorFacturar), color: finanzas.sobregirado ? C.red : C.blue, sub: finanzas.sobregirado ? 'SOBREGIRADO' : 'En presupuesto' },
    { label: 'Total Pagado', value: formatCUP(finanzas.totalPagado), color: C.green, sub: `${finanzas.porcentajePagado.toFixed(1)}% pagado` },
  ]

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (boxW + 2)
    // Fondo
    doc.setFillColor(...C.light)
    doc.roundedRect(x, y, boxW, boxH, 2, 2, 'F')
    // Borde superior con color
    doc.setFillColor(...kpi.color)
    doc.roundedRect(x, y, boxW, 1.5, 0.5, 0.5, 'F')

    // Label
    doc.setTextColor(...C.muted)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.text(kpi.label.toUpperCase(), x + 3, y + 7)

    // Value
    doc.setTextColor(...kpi.color)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text(kpi.value, x + 3, y + 13)

    // Sub
    if (kpi.sub) {
      doc.setTextColor(...C.muted)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.text(kpi.sub, x + 3, y + 18)
    }
  })

  y += boxH + 8

  // ============================================================
  // ALERTAS (si hay)
  // ============================================================
  if (alertas.length > 0) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...C.dark)
    doc.text('Alertas', margin, y)
    y += 5

    alertas.forEach((alerta) => {
      const color = alerta.tipo === 'danger' ? C.red : alerta.tipo === 'warning' ? C.amber : C.blue
      doc.setFillColor(...color)
      doc.roundedRect(margin, y - 3, 2, 5, 0.5, 0.5, 'F')
      doc.setTextColor(...color)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      const lines = doc.splitTextToSize(alerta.mensaje, contentW - 6)
      doc.text(lines, margin + 4, y + 1)
      y += lines.length * 4 + 2
    })

    y += 4
  }

  // ============================================================
  // SECCIÓN 3: TABLA DE CERTIFICACIONES
  // ============================================================
  if (certificaciones.length > 0) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...C.dark)
    doc.text(`Certificaciones del ejercicio (${certificaciones.length})`, margin, y)
    y += 2
    doc.setDrawColor(...C.primary)
    doc.line(margin, y, pageW - margin, y)
    y += 4

    const head = esAdmin
      ? [['Mes', 'Fecha', 'Factura', 'Valor cert.', 'Desc. mat.', 'Total', 'Valor calc.', 'Estado']]
      : [['Mes', 'Fecha', 'Factura', 'Valor cert.', 'Desc. mat.', 'Total', 'Estado']]

    const body = certificaciones.map((c) => {
      const row = [
        c.mes,
        formatDate(c.fecha),
        c.numeroFactura ?? '—',
        formatCUP(c.valorCertificado),
        formatCUP(c.descuentoMateriales),
        formatCUP(c.totalFactura),
      ]
      if (esAdmin) {
        row.push(c.valorCalculado !== null ? formatCUP(c.valorCalculado) : '—')
      }
      row.push(c.pagada ? 'Pagada' : 'Pendiente')
      return row
    })

    // Fila de totales
    const totalRow = ['', '', 'TOTALES', formatCUP(finanzas.totalCertificadoBruto), formatCUP(finanzas.totalDescuentoMateriales), formatCUP(finanzas.totalCertificado)]
    if (esAdmin) totalRow.push('')
    totalRow.push('')

    autoTable(doc, {
      startY: y,
      head,
      body: [...body, totalRow],
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 1.5 },
      headStyles: { fillColor: C.primary, textColor: C.white, fontSize: 8 },
      footStyles: { fillColor: C.light, textColor: C.dark, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 22 },  // Mes
        1: { cellWidth: 20 },  // Fecha
        3: { halign: 'right' },  // Valor cert.
        4: { halign: 'right' },  // Desc. mat.
        5: { halign: 'right', fontStyle: 'bold', textColor: C.primary },  // Total
      },
      margin: { left: margin, right: margin },
    })

    // @ts-expect-error - autoTable añade lastAutoTable al doc
    y = doc.lastAutoTable.finalY + 8
  }

  // Verificar si necesitamos nueva página para almacén
  if (y > pageH - 60) {
    doc.addPage()
    y = margin + 5
  }

  // ============================================================
  // SECCIÓN 4: ALMACÉN VINCULADO
  // ============================================================
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...C.dark)
  doc.text('Almacén vinculado', margin, y)
  y += 2
  doc.setDrawColor(...C.primary)
  doc.line(margin, y, pageW - margin, y)
  y += 6

  autoTable(doc, {
    startY: y,
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 2 },
    body: [
      ['Vales de salida', String(almacen.cantidadVales), formatCUP(almacen.totalVales)],
      ['Ofertas comerciales', String(almacen.cantidadOfertas), '—'],
      ['Facturas comerciales', String(almacen.cantidadFacturasComerciales), '—'],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', textColor: C.muted, cellWidth: 60 },
      1: { halign: 'right', textColor: C.text, cellWidth: 30 },
      2: { halign: 'right', textColor: C.text, cellWidth: 50 },
    },
    margin: { left: margin, right: margin },
  })

  // @ts-expect-error - autoTable añade lastAutoTable al doc
  y = doc.lastAutoTable.finalY + 8

  // ============================================================
  // SECCIÓN 5: ADJUNTOS (si hay)
  // ============================================================
  if (adjuntos.length > 0) {
    if (y > pageH - 40) {
      doc.addPage()
      y = margin + 5
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...C.dark)
    doc.text(`Adjuntos (${adjuntos.length})`, margin, y)
    y += 2
    doc.setDrawColor(...C.primary)
    doc.line(margin, y, pageW - margin, y)
    y += 6

    autoTable(doc, {
      startY: y,
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 1.5 },
      body: adjuntos.map((adj) => [
        adj.nombre,
        formatDate(adj.createdAt),
        adj.mimeType === 'application/pdf' ? 'PDF' : 'Imagen',
      ]),
      columnStyles: {
        0: { textColor: C.text },
        1: { textColor: C.muted, cellWidth: 30 },
        2: { textColor: C.muted, cellWidth: 20, halign: 'right' },
      },
      margin: { left: margin, right: margin },
    })

    // @ts-expect-error - autoTable añade lastAutoTable al doc
    y = doc.lastAutoTable.finalY + 8
  }

  // ============================================================
  // PIE DE PÁGINA (todas las páginas)
  // ============================================================
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setDrawColor(...C.light)
    doc.setLineWidth(0.3)
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    doc.text(`ConstrucHub · Informe de Objeto de Obra · Ejercicio ${objeto.ejercicio.anio}`, margin, pageH - 7)
    doc.text(`Página ${i} de ${pageCount}`, pageW - margin, pageH - 7, { align: 'right' })
  }

  // Guardar
  const nombreArchivo = `Informe_${objeto.nombre.replace(/\s+/g, '_').substring(0, 40)}_${objeto.ejercicio.anio}.pdf`
  doc.save(nombreArchivo)
}
