// ===================================================================
// GENERADOR DE PDF — Estado de Certificaciones (tabla pivote, apaisado)
// ===================================================================
// PDF ejecutivo construido sobre el kit de diseño compartido:
//   - Cabecera de marca + KPIs (total certificado, pagado, pendiente,
//     cantidad con desglose pagadas/pendientes y media mensual)
//   - Tabla pivote mes × objeto con obra, constructor, cantidad de
//     certificaciones, totales por mes y % del total por objeto
//   - Pie corporativo con paginación
// ===================================================================

import jsPDF from 'jspdf'
import type { InformeCertificacionesData } from '@/presentation/viewmodels/informes.viewmodel'
import {
  PDF_C, metricasPagina, cabeceraPDF, pieDePagina, tituloSeccion,
  filaKPIs, tablaPDF, finalY, bloqueVacio, nota, formatCUP2, formatImporte, formatCompacto, mesCorto,
} from '@/presentation/components/compartidos/pdf-kit'
import type { ColumnasTablaPDF } from '@/presentation/components/compartidos/pdf-kit'
import { formatFechaUTC as formatDate } from '@/lib/format'

export function exportarInformeCertificacionesPDF(informe: InformeCertificacionesData): void {
  const { ejercicio, meses, objetos, totalesPorMes, totales, distribucionPago } = informe
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' })
  const { margin, contentW } = metricasPagina(doc)
  let y = 0

  // ============================================================
  // CABECERA DE MARCA
  // ============================================================
  y = cabeceraPDF(doc, {
    titulo: 'Estado de Certificaciones',
    subtitulo: `${totales.cantidadCertificaciones} certificaciones en ${totales.cantidadObjetos} objetos · ${distribucionPago.pagadas} pagadas · ${distribucionPago.pendientes} pendientes`,
    meta: [
      `Emitido: ${formatDate(new Date().toISOString())}`,
      `Ejercicio: ${ejercicio.anio ?? '—'}`,
    ],
  })

  // ============================================================
  // KPIs
  // ============================================================
  const mediaMensual = meses.length > 0 ? totales.totalCertificado / meses.length : 0
  y = filaKPIs(doc, y, [
    { label: 'Total Certificado', value: formatCUP2(totales.totalCertificado), color: PDF_C.primary },
    { label: 'Total Pagado', value: formatCUP2(totales.totalPagado), color: PDF_C.green, sub: distribucionPago.pagadas > 0 ? `${((totales.totalPagado / Math.max(totales.totalCertificado, 1)) * 100).toFixed(1)}% del certificado` : undefined },
    { label: 'Pendiente Pago', value: formatCUP2(totales.totalPendiente), color: PDF_C.amber, sub: `${distribucionPago.pendientes} pendientes de cobro` },
    { label: 'Certificaciones', value: String(totales.cantidadCertificaciones), color: PDF_C.accent, sub: `${distribucionPago.pagadas} pagadas · ${distribucionPago.pendientes} pendientes` },
    { label: 'Media Mensual', value: formatCUP2(mediaMensual), color: PDF_C.muted, sub: `en ${meses.length} meses con actividad` },
  ], 20)

  // ============================================================
  // TABLA PIVOTE
  // ============================================================
  y = tituloSeccion(doc, y, 1, `Certificaciones por objeto y mes (${objetos.length})`)

  if (objetos.length > 0 && meses.length > 0) {
    const head = [
      ['Objeto', 'Constructor', 'Cert.', ...meses.map(mesCorto), 'Total', 'Pagado', 'Pend.', '% Total'],
    ]
    const body = objetos.map((o) => [
      o.objetoNombre,
      o.constructorNombre ?? '—',
      String(o.cantidadCertificaciones),
      ...o.meses.map((m) => (m > 0 ? formatCompacto(m) : '—')),
      formatImporte(o.total),
      formatImporte(o.totalPagado),
      formatImporte(o.totalPendiente),
      totales.totalCertificado > 0 ? `${((o.total / totales.totalCertificado) * 100).toFixed(1)}%` : '—',
    ])
    const foot: string[][] = [[
      'TOTALES', '', String(totales.cantidadCertificaciones),
      ...totalesPorMes.map((v) => (v > 0 ? formatCompacto(v) : '—')),
      formatImporte(totales.totalCertificado),
      formatImporte(totales.totalPagado),
      formatImporte(totales.totalPendiente),
      '100%',
    ]]

    // Estilos por columna (los meses son columnas dinámicas).
    // El constructor queda SIN ancho fijo: absorbe la holgura restante
    // de la página apaisada y evita el ajuste forzado de autoTable.
    const columnStyles: ColumnasTablaPDF = {
      0: { cellWidth: 38, fontStyle: 'bold' },
      1: {},
      2: { cellWidth: 8, halign: 'center' },
    }
    meses.forEach((_, i) => {
      columnStyles[3 + i] = { halign: 'center', cellWidth: 7.4 }
    })
    const colTotal = 3 + meses.length
    columnStyles[colTotal] = { halign: 'right', cellWidth: 26, fontStyle: 'bold', textColor: PDF_C.primary }
    columnStyles[colTotal + 1] = { halign: 'right', cellWidth: 24, textColor: PDF_C.green }
    columnStyles[colTotal + 2] = { halign: 'right', cellWidth: 24 }
    columnStyles[colTotal + 3] = { halign: 'right', cellWidth: 13 }

    tablaPDF(doc, {
      startY: y,
      head,
      body: [...body, foot],
      theme: 'grid',
      styles: { fontSize: 6, cellPadding: 1, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.12 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 6, halign: 'center' },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 1.4 },
      columnStyles,
      margin: { left: margin, right: margin },
    })
    y = finalY(doc) + 6
    y = nota(doc, y, 'Importes en CUP. Valores de meses en notación compacta (k = miles, M = millones).')
  } else {
    y = bloqueVacio(doc, y, 'No hay certificaciones registradas en el ejercicio.')
  }

  // ============================================================
  // PIE CORPORATIVO
  // ============================================================
  pieDePagina(doc, {
    informe: 'Estado de Certificaciones',
    detalle: ejercicio.anio ? `Ejercicio ${ejercicio.anio}` : undefined,
  })

  doc.save(`Informe_Certificaciones_${ejercicio.anio}.pdf`)
}
