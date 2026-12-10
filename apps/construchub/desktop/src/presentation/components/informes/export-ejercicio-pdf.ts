// ===================================================================
// GENERADOR DE PDF — Comparativa de Objetos del Ejercicio (apaisado)
// ===================================================================
// PDF ejecutivo construido sobre el kit de diseño compartido:
//   - Cabecera de marca + KPIs globales (contratado, certificado
//     con % global, pendiente facturar, pagado, pendiente de pago)
//   - Distribución por estado (sobregirados / en presupuesto /
//     sin certificar / completos) con colores semáforo
//   - Tabla comparativa: constructor, certificaciones, % ejecución,
//     % pagado y estado coloreado por objeto
//   - Ranking de los 5 objetos más certificados
//   - Top constructores por volumen contratado y certificado
//   - Pie corporativo con paginación
// ===================================================================

import jsPDF from 'jspdf'
import type { InformeEjercicioData } from '@/presentation/viewmodels/informes.viewmodel'
import {
  PDF_C, metricasPagina, cabeceraPDF, pieDePagina, tituloSeccion,
  filaKPIs, asegurarEspacio, tablaPDF, finalY, bloqueVacio, nota, formatCUP2, formatImporte,
} from '@/presentation/components/compartidos/pdf-kit'
import { formatFechaUTC as formatDate } from '@/lib/format'

const ETIQUETAS_ESTADO: Record<string, string> = {
  sobregirado: 'SOBREGIRADO',
  en_presupuesto: 'EN PRESUPUESTO',
  sin_certificar: 'SIN CERTIFICAR',
  totalmente_certificado: 'COMPLETO',
}

const COLORES_ESTADO: Record<string, [number, number, number]> = {
  sobregirado: PDF_C.red,
  en_presupuesto: PDF_C.blue,
  sin_certificar: PDF_C.muted,
  totalmente_certificado: PDF_C.green,
}

export function exportarInformeEjercicioPDF(informe: InformeEjercicioData): void {
  const { ejercicio, objetos, ranking, distribucion, topConstructores, totales } = informe
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' })
  const { margin, contentW } = metricasPagina(doc)
  let y = 0
  let seccion = 0

  // ============================================================
  // CABECERA DE MARCA
  // ============================================================
  y = cabeceraPDF(doc, {
    titulo: 'Comparativa de Objetos del Ejercicio',
    subtitulo: `${totales.cantidadObjetos} objeto(s) · ${objetos.reduce((s, o) => s + o.cantidadCertificaciones, 0)} certificaciones`,
    meta: [
      `Emitido: ${formatDate(new Date().toISOString())}`,
      `Ejercicio: ${ejercicio.anio ?? '—'}`,
    ],
  })

  // ============================================================
  // KPIs GLOBALES
  // ============================================================
  y = filaKPIs(doc, y, [
    { label: 'Total Contratado', value: formatCUP2(totales.valorTotalContratado), color: PDF_C.primary },
    {
      label: 'Total Certificado',
      value: formatCUP2(totales.totalCertificado),
      color: PDF_C.accent,
      sub: `${totales.porcentajeEjecucion.toFixed(1)}% ejecutado`,
    },
    {
      label: 'Pendiente Facturar',
      value: formatCUP2(totales.pendientePorFacturar),
      color: totales.pendientePorFacturar < 0 ? PDF_C.red : PDF_C.blue,
    },
    { label: 'Total Pagado', value: formatCUP2(totales.totalPagado), color: PDF_C.green, sub: `${totales.porcentajePagado.toFixed(1)}% pagado` },
    { label: 'Pendiente de Pago', value: formatCUP2(totales.totalPendientePago), color: PDF_C.amber },
  ], 20)

  // ============================================================
  // §1 DISTRIBUCIÓN POR ESTADO
  // ============================================================
  seccion += 1
  y = tituloSeccion(doc, y, seccion, 'Distribución de objetos por estado')

  const distItems = [
    { label: 'Sobregirados', value: distribucion.sobregirado, color: PDF_C.red },
    { label: 'En presupuesto', value: distribucion.en_presupuesto, color: PDF_C.blue },
    { label: 'Sin certificar', value: distribucion.sin_certificar, color: PDF_C.muted },
    { label: 'Totalmente certificados', value: distribucion.totalmente_certificado, color: PDF_C.green },
  ]
  y = filaKPIs(doc, y, distItems.map((d) => ({
    label: d.label,
    value: String(d.value),
    color: d.color,
    sub: totales.cantidadObjetos > 0 ? `${((d.value / totales.cantidadObjetos) * 100).toFixed(0)}% de los objetos` : '—',
  })), 16)

  // ============================================================
  // §2 TABLA COMPARATIVA
  // ============================================================
  seccion += 1
  y = tituloSeccion(doc, y, seccion, `Comparativa por objeto (${objetos.length})`)

  if (objetos.length > 0) {
    tablaPDF(doc, {
      startY: y,
      head: [['Objeto', 'Obra', 'Constructor', 'Contratado', 'Certificado', 'Pendiente', 'Pagado', '% Ejec.', '% Pag.', 'Cert.', 'Estado']],
      body: objetos.map((o) => [
        o.nombre,
        o.obra.nombre,
        o.constructorContratado,
        formatImporte(o.valorTotalContratado),
        formatImporte(o.totalCertificado),
        formatImporte(o.pendientePorFacturar),
        formatImporte(o.totalPagado),
        `${o.porcentajeEjecucion.toFixed(0)}%`,
        `${o.porcentajePagado.toFixed(0)}%`,
        String(o.cantidadCertificaciones),
        ETIQUETAS_ESTADO[o.estado] ?? o.estado,
      ]),
      foot: [[
        '', 'TOTALES', '',
        formatImporte(totales.valorTotalContratado),
        formatImporte(totales.totalCertificado),
        formatImporte(totales.pendientePorFacturar),
        formatImporte(totales.totalPagado),
        `${totales.porcentajeEjecucion.toFixed(0)}%`,
        `${totales.porcentajePagado.toFixed(0)}%`,
        '',
        '',
      ]],
      styles: { fontSize: 7, cellPadding: 1.4, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 7 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 42 },
        1: { cellWidth: 38 },
        2: { cellWidth: 34 },
        3: { halign: 'right' },
        4: { halign: 'right', fontStyle: 'bold', textColor: PDF_C.primary },
        5: { halign: 'right' },
        6: { halign: 'right', textColor: PDF_C.green },
        7: { halign: 'right' },
        8: { halign: 'right' },
        9: { halign: 'right' },
        10: { halign: 'center' },
      },
      margin: { left: margin, right: margin },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 10) {
          const texto = String(data.cell.text)
          const color = texto === 'SOBREGIRADO'
            ? PDF_C.red
            : texto === 'COMPLETO'
              ? PDF_C.green
              : texto === 'SIN CERTIFICAR'
                ? PDF_C.muted
                : PDF_C.blue
          data.cell.styles.textColor = color
          data.cell.styles.fontStyle = 'bold'
        }
      },
    })
    y = finalY(doc) + 5
    y = nota(doc, y, 'Importes en CUP.')
  } else {
    y = bloqueVacio(doc, y, 'No hay objetos registrados en el ejercicio.')
  }

  // ============================================================
  // §3 RANKING — OBJETOS MÁS CERTIFICADOS (top 5)
  // ============================================================
  if (ranking.length > 0) {
    seccion += 1
    y = asegurarEspacio(doc, y, 50)
    y = tituloSeccion(doc, y, seccion, 'Ranking — objetos con mayor certificación')

    tablaPDF(doc, {
      startY: y,
      head: [['#', 'Objeto', 'Obra', 'Constructor', 'Certificado', '% Ejec.']],
      body: ranking.slice(0, 5).map((o, i) => [
        String(i + 1),
        o.nombre,
        o.obra.nombre,
        o.constructorContratado,
        formatImporte(o.totalCertificado),
        `${o.porcentajeEjecucion.toFixed(0)}%`,
      ]),
      styles: { fontSize: 7.5, cellPadding: 1.6, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 7.5 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
        4: { halign: 'right', fontStyle: 'bold', textColor: PDF_C.primary },
        5: { halign: 'right' },
      },
      margin: { left: margin, right: margin },
    })
    y = finalY(doc) + 8
  }

  // ============================================================
  // §4 TOP CONSTRUCTORES
  // ============================================================
  if (topConstructores.length > 0) {
    seccion += 1
    y = asegurarEspacio(doc, y, 50)
    y = tituloSeccion(doc, y, seccion, 'Constructores con mayor volumen')

    tablaPDF(doc, {
      startY: y,
      head: [['#', 'Constructor', 'Objetos', 'Contratado', 'Certificado', '% del certificado total']],
      body: topConstructores.slice(0, 8).map((c, i) => [
        String(i + 1),
        c.nombre,
        String(c.cantidadObjetos),
        formatImporte(c.totalContratado),
        formatImporte(c.totalCertificado),
        totales.totalCertificado > 0 ? `${((c.totalCertificado / totales.totalCertificado) * 100).toFixed(1)}%` : '—',
      ]),
      styles: { fontSize: 7.5, cellPadding: 1.6, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 7.5 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
        3: { halign: 'right' },
        4: { halign: 'right', fontStyle: 'bold', textColor: PDF_C.primary },
        5: { halign: 'right' },
      },
      margin: { left: margin, right: margin },
    })
    y = finalY(doc) + 6
  }

  // ============================================================
  // PIE CORPORATIVO
  // ============================================================
  pieDePagina(doc, {
    informe: 'Comparativa de Objetos del Ejercicio',
    detalle: ejercicio.anio ? `Ejercicio ${ejercicio.anio}` : undefined,
  })

  doc.save(`Informe_Comparativa_${ejercicio.anio}.pdf`)
}
