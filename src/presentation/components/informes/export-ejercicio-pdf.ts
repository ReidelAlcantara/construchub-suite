// ===================================================================
// GENERADOR DE PDF — Comparativa de Objetos del Ejercicio
// ===================================================================

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { InformeEjercicioData } from '@/presentation/viewmodels/informes.viewmodel'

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
}

function formatCUP(n: number): string {
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

export function exportarInformeEjercicioPDF(informe: InformeEjercicioData): void {
  const { ejercicio, objetos, totales } = informe
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 15

  // === PORTADA ===
  doc.setFillColor(...C.primary)
  doc.rect(0, 0, pageW, 38, 'F')
  doc.setFillColor(...C.accent)
  doc.rect(0, 38, pageW, 2, 'F')
  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.text('Comparativa de Objetos del Ejercicio', margin, 18)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.text(`Ejercicio ${ejercicio.anio} · ${totales.cantidadObjetos} objeto(s)`, margin, 26)
  doc.setFontSize(9)
  doc.text(`Emitido: ${new Date().toLocaleDateString('es-CU')}`, pageW - margin, 18, { align: 'right' })

  let y = 50

  // === KPIs ===
  const boxW = (pageW - margin * 2 - 9) / 4
  const kpis = [
    { label: 'Total Contratado', value: formatCUP(totales.valorTotalContratado), color: C.primary },
    { label: 'Total Certificado', value: formatCUP(totales.totalCertificado), color: C.accent },
    { label: 'Pendiente Fact.', value: formatCUP(totales.pendientePorFacturar), color: totales.pendientePorFacturar < 0 ? C.red : C.muted },
    { label: 'Total Pagado', value: formatCUP(totales.totalPagado), color: C.green },
  ]
  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (boxW + 3)
    doc.setFillColor(...C.light)
    doc.roundedRect(x, y, boxW, 18, 2, 2, 'F')
    doc.setFillColor(...kpi.color)
    doc.roundedRect(x, y, boxW, 1.5, 0.5, 0.5, 'F')
    doc.setTextColor(...C.muted)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.text(kpi.label.toUpperCase(), x + 3, y + 6)
    doc.setTextColor(...kpi.color)
    doc.setFontSize(9)
    doc.text(kpi.value, x + 3, y + 12)
  })
  y += 24

  // === Tabla principal ===
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...C.dark)
  doc.text('Lista de objetos', margin, y)
  y += 4

  autoTable(doc, {
    startY: y,
    head: [['Objeto', 'Obra', 'Contratado', 'Certificado', 'Pendiente', 'Pagado', '% Ejec.', 'Estado']],
    body: objetos.map((o) => [
      o.nombre.substring(0, 30),
      o.obra.nombre.substring(0, 25),
      formatCUP(o.valorTotalContratado),
      formatCUP(o.totalCertificado),
      formatCUP(o.pendientePorFacturar),
      formatCUP(o.totalPagado),
      `${o.porcentajeEjecucion.toFixed(0)}%`,
      o.estado === 'sobregirado' ? 'SOBREGIRADO' :
      o.estado === 'sin_certificar' ? 'SIN CERTIFICAR' :
      o.estado === 'totalmente_certificado' ? 'COMPLETO' : 'EN PRESUPUESTO',
    ]),
    foot: [['', 'TOTALES', formatCUP(totales.valorTotalContratado), formatCUP(totales.totalCertificado), formatCUP(totales.pendientePorFacturar), formatCUP(totales.totalPagado), `${totales.porcentajeEjecucion.toFixed(0)}%`, '']],
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 1.5 },
    headStyles: { fillColor: C.primary, textColor: C.white, fontSize: 7 },
    footStyles: { fillColor: C.light, textColor: C.dark, fontStyle: 'bold' },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right', textColor: C.primary, fontStyle: 'bold' },
      4: { halign: 'right' },
      5: { halign: 'right', textColor: C.green },
      6: { halign: 'right' },
    },
    margin: { left: margin, right: margin },
  })

  // === Pie ===
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setDrawColor(...C.light)
    doc.line(margin, 200, pageW - margin, 200)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    doc.text(`ConstrucHub · Comparativa de Objetos · Ejercicio ${ejercicio.anio}`, margin, 205)
    doc.text(`Página ${i} de ${pageCount}`, pageW - margin, 205, { align: 'right' })
  }

  doc.save(`Informe_Comparativa_${ejercicio.anio}.pdf`)
}
