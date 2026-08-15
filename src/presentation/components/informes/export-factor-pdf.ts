// ===================================================================
// GENERADOR DE PDF — Informe de Factor Calculado (solo Dueño)
// ===================================================================

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { InformeFactorCalculadoData } from '@/presentation/viewmodels/informes.viewmodel'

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
  const { ejercicio, factorGlobal, porConstructor, totales, resumenFactores } = informe
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 15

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
  doc.text(`Ejercicio ${ejercicio.anio} · Solo certificaciones pendientes de pago`, margin, 26)
  doc.setFontSize(9)
  doc.text(`Emitido: ${formatDate(new Date().toISOString())}`, pageW - margin, 18, { align: 'right' })
  doc.text('CONFIDENCIAL · Solo Dueño', pageW - margin, 26, { align: 'right' })

  let y = 50

  // === KPIs ===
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
    if (xFactor > pageW - 60) { xFactor = margin; y += 14 }
  }
  y += 18

  // === Tabla por constructor ===
  for (const grupo of porConstructor) {
    if (y > 250) { doc.addPage(); y = 20 }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...C.dark)
    doc.text(grupo.constructorNombre, margin, y)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    const factorLabel = grupo.factorOrigen === 'constructor' ? 'Personalizado' : grupo.factorOrigen === 'mixto' ? 'Mixto' : 'Global'
    doc.text(`Factor: ${grupo.factor}% (${factorLabel}) · ${grupo.cantidadCertificaciones} cert. · Calculado: ${formatCUP(grupo.totalCalculado)}`, margin, y + 4)
    y += 8

    autoTable(doc, {
      startY: y,
      head: [['Mes', 'Fecha', 'Obra', 'Objeto', 'Facturado', 'Factor', 'Calculado']],
      body: grupo.certificaciones.map((c) => [
        c.mes,
        formatDate(c.fecha),
        c.obraNombre.substring(0, 25),
        c.objetoNombre.substring(0, 25),
        formatCUP(c.totalFactura),
        `${c.factor}%`,
        formatCUP(c.valorCalculado),
      ]),
      foot: [['', '', '', 'SUBTOTAL', formatCUP(grupo.totalFacturado), '', formatCUP(grupo.totalCalculado)]],
      theme: 'striped',
      styles: { fontSize: 7, cellPadding: 1.5 },
      headStyles: { fillColor: C.primary, textColor: C.white, fontSize: 7 },
      footStyles: { fillColor: C.light, textColor: C.dark, fontStyle: 'bold' },
      columnStyles: {
        4: { halign: 'right' },
        5: { halign: 'right', textColor: grupo.factorOrigen === 'constructor' ? C.primary : C.muted },
        6: { halign: 'right', fontStyle: 'bold', textColor: C.primary },
      },
      margin: { left: margin, right: margin },
    })
    // @ts-expect-error
    y = doc.lastAutoTable.finalY + 6
  }

  // === Total general ===
  if (y > 250) { doc.addPage(); y = 20 }
  doc.setFillColor(...C.primary)
  doc.roundedRect(margin, y, pageW - margin * 2, 16, 2, 2, 'F')
  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('SUMA TOTAL DE VALORES CALCULADOS', margin + 4, y + 7)
  doc.setFontSize(14)
  doc.text(formatCUP(totales.totalGeneralCalculado), margin + 4, y + 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text(`Sobre ${formatCUP(totales.totalGeneralFacturado)} facturado`, pageW - margin - 4, y + 7, { align: 'right' })
  const pct = totales.totalGeneralFacturado > 0 ? (totales.totalGeneralCalculado / totales.totalGeneralFacturado * 100).toFixed(2) : '0'
  doc.text(`${pct}%`, pageW - margin - 4, y + 13, { align: 'right' })

  // === Pie de página ===
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setDrawColor(...C.light)
    doc.line(margin, 287, pageW - margin, 287)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    doc.text(`ConstrucHub · Informe de Factor Calculado · Ejercicio ${ejercicio.anio} · CONFIDENCIAL`, margin, 292)
    doc.text(`Página ${i} de ${pageCount}`, pageW - margin, 292, { align: 'right' })
  }

  doc.save(`Informe_Factor_Calculado_${ejercicio.anio}.pdf`)
}
