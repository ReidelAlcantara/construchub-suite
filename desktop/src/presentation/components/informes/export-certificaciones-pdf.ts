// ===================================================================
// GENERADOR DE PDF — Estado de Certificaciones (tabla pivote)
// ===================================================================

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { InformeCertificacionesData } from '@/presentation/viewmodels/informes.viewmodel'

type RGB = [number, number, number]
const C = {
  primary: [124, 58, 237] as RGB,
  accent: [6, 182, 212] as RGB,
  dark: [15, 23, 42] as RGB,
  muted: [100, 116, 139] as RGB,
  light: [241, 245, 249] as RGB,
  white: [255, 255, 255] as RGB,
  green: [34, 197, 94] as RGB,
  amber: [245, 158, 11] as RGB,
}

function formatCUP(n: number): string {
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n) + ' CUP'
}

function formatCompact(n: number): string {
  if (n === 0) return '—'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`
  return String(n)
}

export function exportarInformeCertificacionesPDF(informe: InformeCertificacionesData): void {
  const { ejercicio, meses, objetos, totalesPorMes, totales, distribucionPago } = informe
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' })
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 12

  // === PORTADA ===
  doc.setFillColor(...C.primary)
  doc.rect(0, 0, pageW, 38, 'F')
  doc.setFillColor(...C.accent)
  doc.rect(0, 38, pageW, 2, 'F')
  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text('Estado de Certificaciones', margin, 18)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.text(`Ejercicio ${ejercicio.anio} · ${totales.cantidadCertificaciones} cert. en ${totales.cantidadObjetos} objetos`, margin, 26)
  doc.setFontSize(9)
  doc.text(`Emitido: ${new Date().toLocaleDateString('es-CU')}`, pageW - margin, 18, { align: 'right' })

  let y = 48

  // === KPIs ===
  const boxW = (pageW - margin * 2 - 9) / 4
  const kpis = [
    { label: 'Total Certificado', value: formatCUP(totales.totalCertificado), color: C.primary },
    { label: 'Total Pagado', value: formatCUP(totales.totalPagado), color: C.green },
    { label: 'Pendiente Pago', value: formatCUP(totales.totalPendiente), color: C.amber },
    { label: 'Certificaciones', value: String(totales.cantidadCertificaciones), color: C.muted },
  ]
  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (boxW + 3)
    doc.setFillColor(...C.light)
    doc.roundedRect(x, y, boxW, 16, 2, 2, 'F')
    doc.setFillColor(...kpi.color)
    doc.roundedRect(x, y, boxW, 1.5, 0.5, 0.5, 'F')
    doc.setTextColor(...C.muted)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.text(kpi.label.toUpperCase(), x + 3, y + 6)
    doc.setTextColor(...kpi.color)
    doc.setFontSize(9)
    doc.text(kpi.value, x + 3, y + 11)
  })
  y += 22

  // === Tabla pivote ===
  const head = [['Objeto', ...meses, 'Total', 'Pagado', 'Pend.']]
  const body = objetos.map((o) => [
    o.objetoNombre.substring(0, 22),
    ...o.meses.map((m) => m > 0 ? formatCompact(m) : '—'),
    formatCUP(o.total),
    formatCUP(o.totalPagado),
    formatCUP(o.totalPendiente),
  ])
  const foot = [['TOTALES', ...totalesPorMes.map((v) => v > 0 ? formatCompact(v) : '—'), formatCUP(totales.totalCertificado), formatCUP(totales.totalPagado), formatCUP(totales.totalPendiente)]]

  autoTable(doc, {
    startY: y,
    head,
    body: [...body, foot],
    theme: 'grid',
    styles: { fontSize: 6, cellPadding: 1, lineColor: [220, 220, 220] },
    headStyles: { fillColor: C.primary, textColor: C.white, fontSize: 6 },
    footStyles: { fillColor: C.light, textColor: C.dark, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 50, fontStyle: 'bold' },
    },
    margin: { left: margin, right: margin },
  })

  // === Pie ===
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    doc.text(`ConstrucHub · Estado de Certificaciones · Ejercicio ${ejercicio.anio}`, margin, 205)
    doc.text(`Página ${i} de ${pageCount}`, pageW - margin, 205, { align: 'right' })
  }

  doc.save(`Informe_Certificaciones_${ejercicio.anio}.pdf`)
}
