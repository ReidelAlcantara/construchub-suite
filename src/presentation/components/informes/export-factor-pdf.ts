// ===================================================================
// GENERADOR DE PDF — Informe de Factor Calculado (solo Dueño)
// ===================================================================
// Genera un PDF profesional con:
//   - Portada con título y datos del ejercicio
//   - KPIs generales combinados
//   - Resumen de factores aplicados
//   - Sección PENDIENTES de pago (KPIs + tabla por constructor)
//   - Sección PAGADAS (KPIs + tabla por constructor)
//   - Total general destacado con desglose pendiente/pagado
//   - Pie con fecha de emisión y paginación
// ===================================================================

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type {
  InformeFactorCalculadoData,
  FactorSeccionData,
  ConstructorFactorGroup,
} from '@/presentation/viewmodels/informes.viewmodel'

type RGB = [number, number, number]
const C = {
  primary: [124, 58, 237] as RGB,
  accent: [6, 182, 212] as RGB,
  dark: [15, 23, 42] as RGB,
  text: [51, 65, 85] as RGB,
  muted: [100, 116, 139] as RGB,
  light: [241, 245, 249] as RGB,
  white: [255, 255, 255] as RGB,
  green: [34, 197, 94] as RGB,
  red: [239, 68, 68] as RGB,
  amber: [245, 158, 11] as RGB,
  emerald: [16, 185, 129] as RGB,
}

function formatCUP(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' })
}

export async function exportarInformeFactorCalculadoPDF(
  informe: InformeFactorCalculadoData,
): Promise<void> {
  const { ejercicio, factorGlobal, pendientes, pagadas, totales, resumenFactores } = informe
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 15
  let y = 50

  // === PORTADA ===
  doc.setFillColor(...C.primary)
  doc.rect(0, 0, pageW, 38, 'F')
  doc.setFillColor(...C.accent)
  doc.rect(0, 38, pageW, 2, 'F')

  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text('Informe de Factor Calculado', margin, 18)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.text(
    `Ejercicio ${ejercicio.anio} · ${totales.cantidadCertificaciones} cert. totales`,
    margin,
    26,
  )
  doc.setFontSize(9)
  doc.text(`Emitido: ${formatDate(new Date().toISOString())}`, pageW - margin, 18, { align: 'right' })
  doc.text('CONFIDENCIAL · Solo Dueño', pageW - margin, 26, { align: 'right' })

  // === KPIs GENERALES ===
  const boxW = (pageW - margin * 2 - 6) / 4
  const boxH = 20
  const kpis = [
    { label: 'Total Facturado', value: formatCUP(totales.totalGeneralFacturado), color: C.primary },
    { label: 'Total Calculado', value: formatCUP(totales.totalGeneralCalculado), color: C.accent },
    { label: 'Certificaciones', value: String(totales.cantidadCertificaciones), color: C.green },
    { label: 'Constructores', value: String(totales.cantidadConstructores), color: C.muted },
  ]
  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (boxW + 2)
    doc.setFillColor(...C.light)
    doc.roundedRect(x, y, boxW, boxH, 2, 2, 'F')
    doc.setFillColor(...kpi.color)
    doc.roundedRect(x, y, boxW, 1.5, 0.5, 0.5, 'F')
    doc.setTextColor(...C.muted)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.text(kpi.label.toUpperCase(), x + 3, y + 7)
    doc.setTextColor(...kpi.color)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text(kpi.value, x + 3, y + 13)
  })
  y += boxH + 8

  // === Resumen de factores ===
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...C.dark)
  doc.text('Factores aplicados', margin, y)
  y += 2
  doc.setDrawColor(...C.primary)
  doc.setLineWidth(0.5)
  doc.line(margin, y, pageW - margin, y)
  y += 6

  // Factor global
  doc.setFillColor(...C.light)
  doc.roundedRect(margin, y, 60, 12, 2, 2, 'F')
  doc.setTextColor(...C.muted)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text('FACTOR GLOBAL', margin + 3, y + 5)
  doc.setTextColor(...C.primary)
  doc.setFontSize(11)
  doc.text(factorGlobal !== null ? `${factorGlobal}%` : 'No configurado', margin + 3, y + 10)

  // Constructores personalizados
  let xFactor = margin + 65
  for (const c of resumenFactores.constructoresPersonalizados) {
    doc.setFillColor(...C.light)
    doc.roundedRect(xFactor, y, 55, 12, 2, 2, 'F')
    doc.setTextColor(...C.muted)
    doc.setFontSize(7)
    doc.text(c.nombre.substring(0, 20), xFactor + 3, y + 5)
    doc.setTextColor(...C.primary)
    doc.setFontSize(11)
    doc.text(`${c.factor}%`, xFactor + 3, y + 10)
    xFactor += 57
    if (xFactor > pageW - 60) {
      xFactor = margin
      y += 14
    }
  }
  y += 18

  // === Función para renderizar una sección (pendientes o pagadas) ===
  function renderSeccion(
    seccion: FactorSeccionData,
    titulo: string,
    colorHeader: RGB,
  ) {
    if (seccion.totales.cantidad === 0) {
      if (y > pageH - 40) {
        doc.addPage()
        y = 20
      }
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(12)
      doc.setTextColor(...colorHeader)
      doc.text(titulo, margin, y)
      y += 5
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(9)
      doc.setTextColor(...C.muted)
      doc.text(
        `No hay certificaciones ${titulo.toLowerCase()} con factor aplicado.`,
        margin,
        y,
      )
      y += 10
      return
    }

    if (y > pageH - 60) {
      doc.addPage()
      y = 20
    }

    // Header de la sección
    doc.setFillColor(...colorHeader)
    doc.roundedRect(margin, y, pageW - margin * 2, 8, 1, 1, 'F')
    doc.setTextColor(...C.white)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(titulo, margin + 3, y + 5.5)
    doc.setFontSize(9)
    doc.text(
      `${seccion.totales.cantidad} cert. · ${formatCUP(seccion.totales.totalCalculado)}`,
      pageW - margin - 3,
      y + 5.5,
      { align: 'right' },
    )
    y += 12

    // KPIs de la sección
    const kpiSecW = (pageW - margin * 2 - 6) / 4
    const kpiSecH = 14
    const kpisSec = [
      { label: 'Facturado', value: formatCUP(seccion.totales.totalFacturado) },
      { label: 'Calculado', value: formatCUP(seccion.totales.totalCalculado) },
      { label: 'Certificaciones', value: String(seccion.totales.cantidad) },
      { label: 'Constructores', value: String(seccion.totales.cantidadConstructores) },
    ]
    kpisSec.forEach((kpi, idx) => {
      const x = margin + idx * (kpiSecW + 2)
      doc.setFillColor(...C.light)
      doc.roundedRect(x, y, kpiSecW, kpiSecH, 1, 1, 'F')
      doc.setFillColor(...colorHeader)
      doc.roundedRect(x, y, kpiSecW, 1, 0.5, 0.5, 'F')
      doc.setTextColor(...C.muted)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(6)
      doc.text(kpi.label.toUpperCase(), x + 2, y + 5)
      doc.setTextColor(...colorHeader)
      doc.setFontSize(8)
      doc.text(kpi.value, x + 2, y + 10)
    })
    y += kpiSecH + 4

    // Tabla por constructor
    for (const grupo of seccion.porConstructor) {
      if (y > pageH - 50) {
        doc.addPage()
        y = 20
      }

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(...C.dark)
      doc.text(grupo.constructorNombre, margin, y)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.setTextColor(...C.muted)
      const factorLabel =
        grupo.factorOrigen === 'constructor'
          ? 'Personalizado'
          : grupo.factorOrigen === 'mixto'
            ? 'Mixto'
            : 'Global'
      doc.text(
        `Factor: ${grupo.factor}% (${factorLabel}) · ${grupo.cantidadCertificaciones} cert. · Calculado: ${formatCUP(grupo.totalCalculado)}`,
        margin,
        y + 4,
      )
      y += 8

      autoTable(doc, {
        startY: y,
        head: [['Mes', 'Fecha', 'Obra', 'Objeto', 'Factura', 'Facturado', 'Factor', 'Calculado']],
        body: grupo.certificaciones.map((c) => [
          c.mes,
          formatDate(c.fecha),
          c.obraNombre.substring(0, 22),
          c.objetoNombre.substring(0, 22),
          c.numeroFactura?.substring(0, 10) ?? '—',
          formatCUP(c.totalFactura),
          `${c.factor}%`,
          formatCUP(c.valorCalculado),
        ]),
        foot: [['', '', '', '', 'SUBTOTAL', formatCUP(grupo.totalFacturado), '', formatCUP(grupo.totalCalculado)]],
        theme: 'striped',
        styles: { fontSize: 6.5, cellPadding: 1.2 },
        headStyles: { fillColor: colorHeader, textColor: C.white, fontSize: 6.5 },
        footStyles: { fillColor: C.light, textColor: C.dark, fontStyle: 'bold' },
        columnStyles: {
          5: { halign: 'right' },
          6: { halign: 'right', textColor: grupo.factorOrigen === 'constructor' ? C.primary : C.muted },
          7: { halign: 'right', fontStyle: 'bold', textColor: C.primary },
        },
        margin: { left: margin, right: margin },
      })
      // @ts-expect-error - autoTable añade finalY al doc
      y = doc.lastAutoTable.finalY + 6
    }
  }

  // === SECCIÓN 1: PENDIENTES DE PAGO ===
  renderSeccion(pendientes, 'Pendientes de Pago', C.amber)

  // === SECCIÓN 2: PAGADAS ===
  renderSeccion(pagadas, 'Pagadas', C.emerald)

  // === Total general destacado ===
  if (y > pageH - 40) {
    doc.addPage()
    y = 20
  }
  y += 5
  doc.setFillColor(...C.primary)
  doc.roundedRect(margin, y, pageW - margin * 2, 24, 2, 2, 'F')
  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('SUMA TOTAL DE VALORES CALCULADOS', margin + 4, y + 7)

  // Desglose pendiente/pagado dentro del total
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...C.amber)
  doc.text(
    `Pendiente: ${formatCUP(totales.totalPendienteCalculado)}`,
    margin + 4,
    y + 13,
  )
  doc.setTextColor(...C.emerald)
  doc.text(
    `Pagado: ${formatCUP(totales.totalPagadoCalculado)}`,
    margin + 4,
    y + 18,
  )

  // Total grande a la derecha
  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(formatCUP(totales.totalGeneralCalculado), pageW - margin - 4, y + 13, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  const pct =
    totales.totalGeneralFacturado > 0
      ? ((totales.totalGeneralCalculado / totales.totalGeneralFacturado) * 100).toFixed(2)
      : '0'
  doc.text(
    `Sobre ${formatCUP(totales.totalGeneralFacturado)} facturado · ${pct}%`,
    pageW - margin - 4,
    y + 18,
    { align: 'right' },
  )

  // === Pie de página ===
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setDrawColor(...C.light)
    doc.line(margin, pageH - 13, pageW - margin, pageH - 13)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    doc.text(
      `ConstrucHub · Informe de Factor Calculado · Ejercicio ${ejercicio.anio} · CONFIDENCIAL`,
      margin,
      pageH - 8,
    )
    doc.text(`Página ${i} de ${pageCount}`, pageW - margin, pageH - 8, { align: 'right' })
  }

  doc.save(`Informe_Factor_Calculado_${ejercicio.anio}.pdf`)
}
