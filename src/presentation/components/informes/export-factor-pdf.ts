// ===================================================================
// GENERADOR DE PDF — Informe de Factor Calculado (solo Dueño)
// ===================================================================
// PDF ejecutivo CONFIDENCIAL construido sobre el kit de diseño
// compartido:
//   - Cabecera de marca con sello confidencial
//   - KPIs generales combinados
//   - Resumen de factores aplicados (global + personalizados)
//   - Sección PENDIENTES de pago: KPIs + tabla por constructor con
//     valor certificado, descuento de materiales, facturado, factor
//     y valor calculado por certificación
//   - Sección PAGADAS con la misma estructura
//   - Total general destacado con desglose pendiente/pagado
//   - Pie corporativo con sello CONFIDENCIAL y paginación
// ===================================================================

import jsPDF from 'jspdf'
import type {
  InformeFactorCalculadoData,
  FactorSeccionData,
} from '@/presentation/viewmodels/informes.viewmodel'
import {
  PDF_C, metricasPagina, cabeceraPDF, pieDePagina, tituloSeccion,
  filaKPIs, asegurarEspacio, tablaPDF, finalY, nota, formatCUP2, formatImporte, formatCompacto,
} from '@/presentation/components/compartidos/pdf-kit'
import type { RGB } from '@/presentation/components/compartidos/pdf-kit'
import { formatFechaUTC as formatDate } from '@/lib/format'

export async function exportarInformeFactorCalculadoPDF(
  informe: InformeFactorCalculadoData,
): Promise<void> {
  const { ejercicio, factorGlobal, pendientes, pagadas, totales, resumenFactores } = informe
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const { margin, contentW } = metricasPagina(doc)
  let y = 0
  let seccion = 0

  // ============================================================
  // CABECERA DE MARCA (confidencial)
  // ============================================================
  y = cabeceraPDF(doc, {
    titulo: 'Informe de Factor Calculado',
    subtitulo: `Ejercicio ${ejercicio.anio ?? '—'} · ${totales.cantidadCertificaciones} certificaciones · ${totales.cantidadConstructores} constructores`,
    confidencial: true,
    meta: [
      `Emitido: ${formatDate(new Date().toISOString())}`,
      'Acceso restringido al Dueño',
    ],
  })

  // ============================================================
  // KPIs GENERALES
  // ============================================================
  y = filaKPIs(doc, y, [
    { label: 'Total Facturado', value: formatCUP2(totales.totalGeneralFacturado), color: PDF_C.primary },
    { label: 'Total Calculado', value: formatCUP2(totales.totalGeneralCalculado), color: PDF_C.accent },
    { label: 'Certificaciones', value: String(totales.cantidadCertificaciones), color: PDF_C.green },
    { label: 'Constructores', value: String(totales.cantidadConstructores), color: PDF_C.muted },
  ])

  // ============================================================
  // §1 FACTORES APLICADOS
  // ============================================================
  seccion += 1
  y = tituloSeccion(doc, y, seccion, 'Factores aplicados')

  // Factor global + constructores personalizados en tarjetas
  const factores: Array<{ nombre: string; valor: string; esGlobal: boolean }> = [
    { nombre: 'FACTOR GLOBAL', valor: factorGlobal !== null ? `${factorGlobal}%` : 'No configurado', esGlobal: true },
    ...resumenFactores.constructoresPersonalizados.map((c) => ({
      nombre: c.nombre,
      valor: `${c.factor}%`,
      esGlobal: false,
    })),
  ]

  const tarjetaW = 56
  const tarjetaH = 13
  let fx = margin
  let fy = y
  factores.forEach((f) => {
    if (fx + tarjetaW > margin + contentW) {
      fx = margin
      fy += tarjetaH + 3
    }
    doc.setFillColor(...PDF_C.lighter)
    doc.setDrawColor(...PDF_C.line)
    doc.setLineWidth(0.2)
    doc.roundedRect(fx, fy, tarjetaW, tarjetaH, 1.8, 1.8, 'FD')
    doc.setFillColor(...(f.esGlobal ? PDF_C.primary : PDF_C.accent))
    doc.roundedRect(fx, fy, tarjetaW, 1.2, 0.6, 0.6, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6)
    doc.setTextColor(...PDF_C.muted)
    const nombre = f.nombre.length > 26 ? `${f.nombre.slice(0, 25)}…` : f.nombre
    doc.text(nombre, fx + 3, fy + 5.5)
    doc.setTextColor(...(f.esGlobal ? PDF_C.primary : PDF_C.accent))
    doc.setFontSize(9.5)
    doc.text(f.valor, fx + 3, fy + 10.5)
    fx += tarjetaW + 3
  })
  y = fy + tarjetaH + 6

  // ============================================================
  // §2/§3 — SECCIONES PENDIENTES Y PAGADAS
  // ============================================================
  function renderSeccion(
    seccionData: FactorSeccionData,
    titulo: string,
    colorHeader: RGB,
  ) {
    if (seccionData.totales.cantidad === 0) {
      y = asegurarEspacio(doc, y, 26)
      y = tituloSeccion(doc, y, seccion, titulo, colorHeader)
      seccion += 1
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(8.5)
      doc.setTextColor(...PDF_C.muted)
      doc.text(
        `No hay certificaciones ${titulo.toLowerCase()} con factor aplicado.`,
        margin,
        y + 2,
      )
      y += 12
      return
    }

    y = asegurarEspacio(doc, y, 70)
    y = tituloSeccion(doc, y, seccion, `${titulo} (${seccionData.totales.cantidad} cert.)`, colorHeader)
    seccion += 1

    // KPIs de la sección
    y = filaKPIs(doc, y, [
      { label: 'Facturado', value: formatCUP2(seccionData.totales.totalFacturado), color: colorHeader },
      { label: 'Calculado', value: formatCUP2(seccionData.totales.totalCalculado), color: colorHeader },
      { label: 'Certificaciones', value: String(seccionData.totales.cantidad), color: colorHeader },
      { label: 'Constructores', value: String(seccionData.totales.cantidadConstructores), color: colorHeader },
    ], 16)

    // Tabla por constructor
    for (const grupo of seccionData.porConstructor) {
      y = asegurarEspacio(doc, y, 60)

      // Encabezado del constructor
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9.5)
      doc.setTextColor(...PDF_C.dark)
      doc.text(grupo.constructorNombre, margin, y)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.setTextColor(...PDF_C.muted)
      const factorLabel =
        grupo.factorOrigen === 'constructor'
          ? 'Factor personalizado'
          : grupo.factorOrigen === 'mixto'
            ? 'Factor mixto'
            : 'Factor global'
      doc.text(
        `${factorLabel}: ${grupo.factor ?? '—'}% · ${grupo.cantidadCertificaciones} cert.`,
        margin,
        y + 3.8,
      )
      y += 8

      tablaPDF(doc, {
        startY: y,
        head: [['Mes', 'Fecha', 'Obra', 'Objeto', 'Factura', 'Valor cert.', 'Desc. mat.', 'Facturado', 'Factor', 'Calculado']],
        body: grupo.certificaciones.map((c) => [
          c.mes,
          formatDate(c.fecha),
          c.obraNombre,
          c.objetoNombre,
          c.numeroFactura ?? '—',
          formatImporte(c.valorCertificado),
          formatImporte(c.descuentoMateriales),
          formatImporte(c.totalFactura),
          `${c.factor}%`,
          formatImporte(c.valorCalculado),
        ]),
        foot: [[
          '', '', '', '', 'SUBTOTAL',
          formatImporte(grupo.certificaciones.reduce((s, c) => s + c.valorCertificado, 0)),
          formatImporte(grupo.certificaciones.reduce((s, c) => s + c.descuentoMateriales, 0)),
          formatImporte(grupo.totalFacturado),
          '',
          formatImporte(grupo.totalCalculado),
        ]],
        styles: { fontSize: 6.5, cellPadding: 1.2, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.12 },
        headStyles: { fillColor: colorHeader, textColor: PDF_C.white, fontSize: 6.5 },
        alternateRowStyles: { fillColor: PDF_C.lighter },
        footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 1.4 },
        columnStyles: {
          0: { cellWidth: 18 },
          1: { cellWidth: 17 },
          2: { cellWidth: 24 },
          3: { cellWidth: 28 },
          5: { halign: 'right' },
          6: { halign: 'right' },
          7: { halign: 'right' },
          8: { halign: 'right' },
          9: { halign: 'right', fontStyle: 'bold', textColor: PDF_C.primary },
        },
        margin: { left: margin, right: margin },
      })
      y = finalY(doc) + 5
      y = nota(doc, y, 'Importes en CUP.')
    }
  }

  renderSeccion(pendientes, 'Pendientes de Pago', PDF_C.amber)
  renderSeccion(pagadas, 'Pagadas', PDF_C.emerald)

  // ============================================================
  // TOTAL GENERAL DESTACADO
  // ============================================================
  y = asegurarEspacio(doc, y, 34)
  y += 2
  const pct =
    totales.totalGeneralFacturado > 0
      ? ((totales.totalGeneralCalculado / totales.totalGeneralFacturado) * 100).toFixed(2)
      : '0'

  // Caja oscura de cierre
  doc.setFillColor(...PDF_C.dark)
  doc.roundedRect(margin, y, contentW, 26, 2.5, 2.5, 'F')
  doc.setFillColor(...PDF_C.accent)
  doc.roundedRect(margin, y, 2.2, 26, 1, 1, 'F')

  doc.setTextColor(...PDF_C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('SUMA TOTAL DE VALORES CALCULADOS', margin + 6, y + 7)

  // Desglose pendiente/pagado
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...PDF_C.amber)
  doc.text(`Pendiente: ${formatCUP2(totales.totalPendienteCalculado)}`, margin + 6, y + 13)
  doc.setTextColor(...PDF_C.emerald)
  doc.text(`Pagado: ${formatCUP2(totales.totalPagadoCalculado)}`, margin + 6, y + 18)

  // Total grande a la derecha
  doc.setTextColor(...PDF_C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text(formatCUP2(totales.totalGeneralCalculado), margin + contentW - 5, y + 13, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...PDF_C.soft)
  doc.text(
    `Sobre ${formatCompacto(totales.totalGeneralFacturado)} facturado · ${pct}%`,
    margin + contentW - 5,
    y + 18.5,
    { align: 'right' },
  )
  y += 32

  // ============================================================
  // PIE CORPORATIVO (confidencial)
  // ============================================================
  pieDePagina(doc, {
    informe: 'Informe de Factor Calculado',
    detalle: ejercicio.anio ? `Ejercicio ${ejercicio.anio}` : undefined,
    confidencial: true,
  })

  doc.save(`Informe_Factor_Calculado_${ejercicio.anio}.pdf`)
}
