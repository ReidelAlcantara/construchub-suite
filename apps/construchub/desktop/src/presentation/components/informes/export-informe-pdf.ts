// ===================================================================
// GENERADOR DE PDF — Informe completo de Objeto de Obra
// ===================================================================
// PDF ejecutivo construido sobre el kit de diseño compartido
// (compartidos/pdf-kit) con TODA la información disponible del
// objeto de obra:
//   §1 Datos generales (obra, constructor, inversionista, NITs,
//      habitaciones, registro)
//   §2 Cronograma de ejecución: fechas, estado con semáforo,
//      modalidad de conteo y avance (v1.20.0 · v1.21.0)
//   §3 Informe de Ejecución de Inversiones: el último elaborado,
//      con actores, cronograma (plan 100% / real %) y redacción
//      (v1.23.0) — ahora con su modalidad de conteo
//   §4 Valores y suplementos: contrato inicial + 4 suplementos + total
//   §5 Resumen financiero: 8 KPIs (contratado, certificado con %,
//      pendiente facturar, pagado, bruto, descuentos, pendiente de
//      pago y cantidad) + alertas
//   §6 Evolución mensual de certificaciones (gráfico de barras)
//   §7 Tabla de certificaciones con estado coloreado y observaciones
//   §8 Almacén vinculado: KPIs + vales con cliente e importe
//   §9 Adjuntos con tipo y tamaño
//   Pie corporativo con paginación en todas las hojas
// ===================================================================

import jsPDF from 'jspdf'
import type { InformeObjetoData } from '@/presentation/viewmodels/informes.viewmodel'
import { formatFechaUTC as formatDate } from '@/lib/format'
import {
  PDF_C, metricasPagina, cabeceraPDF, pieDePagina, tituloSeccion,
  filaKPIs, asegurarEspacio, tablaPDF, finalY, bloqueVacio, nota,
  graficoBarras, leyenda, mesCorto, formatCUP2, formatImporte,
} from '@/presentation/components/compartidos/pdf-kit'
import type { RGB } from '@/presentation/components/compartidos/pdf-kit'
import type { VarianteCronograma } from '@/domain/cronograma'

// === Mapa variante cronograma → color del kit ===
const COLOR_VARIANTE: Record<VarianteCronograma, RGB> = {
  success: PDF_C.green,
  warning: PDF_C.amber,
  danger: PDF_C.red,
  info: PDF_C.blue,
  default: PDF_C.muted,
}

export async function exportarInformeObjetoPDF(
  informe: InformeObjetoData,
  opts: { esAdmin?: boolean } = {},
): Promise<void> {
  const { objeto, cronograma, cronogramaModalidad, ultimoInformeEjecucion, finanzas, certificaciones, almacen, adjuntos, alertas, tendenciaMensual } = informe
  const { esAdmin = false } = opts

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const { margin, contentW } = metricasPagina(doc)
  let y = 0
  let seccion = 0

  // ============================================================
  // CABECERA DE MARCA
  // ============================================================
  y = cabeceraPDF(doc, {
    titulo: 'Informe de Objeto de Obra',
    subtitulo: `${objeto.nombre} · ${objeto.obra.nombre}`,
    meta: [
      `Emitido: ${formatDate(new Date().toISOString())}`,
      `Ejercicio: ${objeto.ejercicio.anio}`,
      `Responsable: ${objeto.usuario.nombre}`,
    ],
  })

  // ============================================================
  // §1 DATOS GENERALES
  // ============================================================
  seccion += 1
  y = tituloSeccion(doc, y, seccion, 'Datos generales')

  tablaPDF(doc, {
    startY: y,
    theme: 'plain',
    styles: { fontSize: 8.5, cellPadding: 1.9, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
    headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 8, fontStyle: 'bold', cellPadding: 2 },
    alternateRowStyles: { fillColor: PDF_C.lighter },
    footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
    body: [
      ['Objeto de obra', objeto.nombre, 'Obra', objeto.obra.nombre],
      ['Constructor', objeto.constructorContratado, 'NIT constructor', objeto.constructorNit ?? '—'],
      ['Entidad inversionista', objeto.entidadInversionistaNombre ?? '—', 'NIT entidad', objeto.entidadInversionistaNit ?? '—'],
      ['Número de contrato', objeto.numeroContrato, 'Responsable', objeto.usuario.nombre],
      ['Instalación hotelera', objeto.obra.instalacionHotelera, 'Cadena hotelera', objeto.obra.cadenaHotelera],
      ['Habitaciones totales', String(objeto.obra.habitacionesTotales), 'Registro del objeto', formatDate(objeto.createdAt)],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', textColor: PDF_C.muted, cellWidth: 35 },
      1: { textColor: PDF_C.text, cellWidth: 55 },
      2: { fontStyle: 'bold', textColor: PDF_C.muted, cellWidth: 35 },
      3: { textColor: PDF_C.text, cellWidth: 55 },
    },
    margin: { left: margin, right: margin },
  })
  y = finalY(doc) + 8

  // ============================================================
  // §2 CRONOGRAMA DE EJECUCIÓN
  // ============================================================
  if (cronograma) {
    seccion += 1
    y = asegurarEspacio(doc, y, 55)
    y = tituloSeccion(doc, y, seccion, 'Cronograma de ejecución')

    const progreso = cronograma.progreso
    tablaPDF(doc, {
      startY: y,
      theme: 'plain',
      styles: { fontSize: 8.5, cellPadding: 1.9, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 8, fontStyle: 'bold', cellPadding: 2 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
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
        [
          'Conteo de días',
          cronogramaModalidad?.etiqueta ?? 'Sábados hábiles',
          'Regla',
          cronogramaModalidad?.descripcion ?? 'Solo domingos y feriados descansan',
        ],
      ],
      columnStyles: {
        0: { fontStyle: 'bold', textColor: PDF_C.muted, cellWidth: 35 },
        1: { textColor: PDF_C.text, cellWidth: 55 },
        2: { fontStyle: 'bold', textColor: PDF_C.muted, cellWidth: 35 },
        3: { textColor: PDF_C.text, cellWidth: 55 },
      },
      margin: { left: margin, right: margin },
    })
    y = finalY(doc) + 7

    // Insignia del estado con color semáforo + descripción
    const colorEstado = COLOR_VARIANTE[cronograma.variante] ?? PDF_C.muted
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    const etiquetaW = doc.getTextWidth(cronograma.etiqueta) + 8
    doc.setFillColor(...colorEstado)
    doc.roundedRect(margin, y - 3.4, etiquetaW, 6, 1.4, 1.4, 'F')
    doc.setTextColor(...PDF_C.white)
    doc.text(cronograma.etiqueta, margin + 4, y + 0.6)
    // Sujeto a la derecha de la insignia
    doc.setTextColor(...PDF_C.muted)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.text(`Sujeto: objeto de obra · Conteo: ${cronogramaModalidad?.etiqueta ?? '—'}`, margin + etiquetaW + 5, y + 0.6)
    y += 7

    doc.setFontSize(8)
    doc.setTextColor(...PDF_C.muted)
    const lineasDescripcion = doc.splitTextToSize(cronograma.descripcion, contentW)
    doc.text(lineasDescripcion, margin, y)
    y += lineasDescripcion.length * 3.8 + 6
  }

  // ============================================================
  // §3 INFORME DE EJECUCIÓN DE INVERSIONES (v1.23.0)
  // ============================================================
  if (ultimoInformeEjecucion) {
    const inf = ultimoInformeEjecucion
    seccion += 1
    y = asegurarEspacio(doc, y, 90)
    y = tituloSeccion(doc, y, seccion, 'Informe de Ejecución de Inversiones')

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...PDF_C.muted)
    doc.text(
      `Último informe elaborado: ${formatDate(inf.fecha)}${inf.elaboradoPor ? ` · por ${inf.elaboradoPor}` : ''}`,
      margin,
      y,
    )
    y += 6

    tablaPDF(doc, {
      startY: y,
      theme: 'plain',
      styles: { fontSize: 8.5, cellPadding: 1.9, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 8, fontStyle: 'bold', cellPadding: 2 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
      body: [
        ['Inversionista', inf.inversionista ?? '—', 'Operador', inf.operador ?? '—'],
        ['Objeto de obra', inf.nombreObjeto, 'Ejecutor', inf.ejecutor ?? '—'],
      ],
      columnStyles: {
        0: { fontStyle: 'bold', textColor: PDF_C.muted, cellWidth: 30 },
        1: { textColor: PDF_C.text, cellWidth: 60 },
        2: { fontStyle: 'bold', textColor: PDF_C.muted, cellWidth: 25 },
        3: { textColor: PDF_C.text, cellWidth: 65 },
      },
      margin: { left: margin, right: margin },
    })
    y = finalY(doc) + 5

    // Cronograma del informe (si procede) — con su modalidad propia.
    if (inf.cronogramaInicio || inf.cronogramaFin) {
      tablaPDF(doc, {
        startY: y,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 1.8, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
        headStyles: { fillColor: PDF_C.light, textColor: PDF_C.muted, fontStyle: 'bold', fontSize: 7.5 },
        alternateRowStyles: { fillColor: PDF_C.lighter },
        footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
        head: [['Inicio', 'Terminación', 'Plan (100%)', 'Real', 'Situación']],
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
          0: { textColor: PDF_C.text, cellWidth: 30 },
          1: { textColor: PDF_C.text, cellWidth: 30 },
          2: { textColor: PDF_C.text, cellWidth: 28 },
          3: { textColor: PDF_C.text, cellWidth: 38 },
          4: { textColor: PDF_C.text, cellWidth: 54 },
        },
        margin: { left: margin, right: margin },
      })
      y = finalY(doc) + 4
    }

    // Redacción del informe (bloques multilínea).
    const bloques: Array<{ titulo: string; texto: string }> = [
      { titulo: 'Estado de la Inversión', texto: inf.estadoInversion },
      { titulo: 'Estado de Suministros', texto: inf.estadoSuministros },
      { titulo: 'Afectaciones', texto: inf.afectaciones || 'Sin afectaciones reportadas.' },
    ]
    for (const bloque of bloques) {
      y = asegurarEspacio(doc, y, 30)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(...PDF_C.muted)
      doc.text(bloque.titulo, margin, y)
      y += 5
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...PDF_C.text)
      doc.setFontSize(8.5)
      const lineas = doc.splitTextToSize(bloque.texto, contentW)
      doc.text(lineas, margin, y)
      y += lineas.length * 4 + 4
    }
  }

  // ============================================================
  // §4 VALORES Y SUPLEMENTOS
  // ============================================================
  seccion += 1
  y = asegurarEspacio(doc, y, 50)
  y = tituloSeccion(doc, y, seccion, 'Valores y suplementos (CUP)')

  const suplementos = finanzas.suplementos
  const filasValores: Array<Array<string | { content: string; styles: Record<string, unknown> }>> = [
    ['Contrato inicial', formatCUP2(finanzas.valorContratoInicial)],
    ['Suplemento 1', formatCUP2(suplementos.suplemento1)],
    ['Suplemento 2', formatCUP2(suplementos.suplemento2)],
    ['Suplemento 3', formatCUP2(suplementos.suplemento3)],
    ['Suplemento 4', formatCUP2(suplementos.suplemento4)],
    [
      { content: 'VALOR TOTAL CONTRATADO', styles: { fontStyle: 'bold', halign: 'right', fillColor: PDF_C.light } },
      { content: formatCUP2(finanzas.valorTotalContratado), styles: { fontStyle: 'bold', textColor: PDF_C.primary, fillColor: PDF_C.light } },
    ],
  ]
  tablaPDF(doc, {
    startY: y,
    theme: 'plain',
    styles: { fontSize: 8.5, cellPadding: 1.9, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
    headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 8, fontStyle: 'bold', cellPadding: 2 },
    alternateRowStyles: { fillColor: PDF_C.lighter },
    footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
    head: [['Concepto', 'Importe']],
    body: filasValores,
    columnStyles: {
      0: { cellWidth: 120 },
      1: { halign: 'right', cellWidth: 60 },
    },
    margin: { left: margin, right: margin },
  })
  y = finalY(doc) + 8

  // ============================================================
  // §5 RESUMEN FINANCIERO (8 KPIs) + ALERTAS
  // ============================================================
  seccion += 1
  y = asegurarEspacio(doc, y, 70)
  y = tituloSeccion(doc, y, seccion, 'Resumen financiero')

  // % certificado del valor contratado (píldora v1.24.0 en PDF)
  const pctCertificado = finanzas.valorTotalContratado > 0
    ? (finanzas.totalCertificado / finanzas.valorTotalContratado) * 100
    : null
  const colorPct = pctCertificado === null
    ? PDF_C.muted
    : pctCertificado > 100
      ? PDF_C.red
      : Math.abs(pctCertificado - 100) < 0.01
        ? PDF_C.accent
        : PDF_C.green

  y = filaKPIs(doc, y, [
    { label: 'Total Contratado', value: formatCUP2(finanzas.valorTotalContratado), color: PDF_C.primary },
    {
      label: 'Total Certificado',
      value: formatCUP2(finanzas.totalCertificado),
      color: colorPct,
      sub: pctCertificado !== null ? `${pctCertificado.toFixed(1)}% del valor contratado` : 'sin valor contratado',
    },
    {
      label: 'Pendiente Facturar',
      value: formatCUP2(finanzas.pendientePorFacturar),
      color: finanzas.sobregirado ? PDF_C.red : PDF_C.blue,
      sub: finanzas.sobregirado ? 'SOBREGIRADO' : 'en presupuesto',
    },
    {
      label: 'Total Pagado',
      value: formatCUP2(finanzas.totalPagado),
      color: PDF_C.green,
      sub: `${finanzas.porcentajePagado.toFixed(1)}% pagado`,
    },
  ])
  y = filaKPIs(doc, y, [
    { label: 'Certificado Bruto', value: formatCUP2(finanzas.totalCertificadoBruto), color: PDF_C.accent, sub: 'antes de descuentos' },
    { label: 'Descuento Materiales', value: formatCUP2(finanzas.totalDescuentoMateriales), color: PDF_C.amber, sub: 'descontado al certificar' },
    { label: 'Pendiente de Pago', value: formatCUP2(finanzas.totalPendientePago), color: PDF_C.amber, sub: `${finanzas.cantidadPendientes} facturas por pagar` },
    { label: 'Certificaciones', value: String(finanzas.cantidadCertificaciones), color: PDF_C.muted, sub: `${finanzas.cantidadPagadas} pagadas · ${finanzas.cantidadPendientes} pendientes` },
  ])

  // Nota de fórmula
  y = nota(doc, y, 'Pendiente por facturar = valor total contratado − total certificado. Pendiente de pago = total certificado − total pagado.')

  // Alertas (si hay)
  if (alertas.length > 0) {
    y = asegurarEspacio(doc, y, alertas.length * 8 + 6)
    alertas.forEach((alerta) => {
      const color = alerta.tipo === 'danger' ? PDF_C.red : alerta.tipo === 'warning' ? PDF_C.amber : PDF_C.blue
      doc.setFillColor(...color)
      doc.roundedRect(margin, y - 3, 2, 5.5, 0.5, 0.5, 'F')
      doc.setTextColor(...color)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.5)
      const lines = doc.splitTextToSize(alerta.mensaje, contentW - 6)
      doc.text(lines, margin + 4.5, y + 1)
      y += lines.length * 4 + 2.5
    })
    y += 3
  }

  // ============================================================
  // §6 EVOLUCIÓN MENSUAL DE CERTIFICACIONES (gráfico)
  // ============================================================
  if (tendenciaMensual.length > 0) {
    seccion += 1
    y = asegurarEspacio(doc, y, 60)
    y = tituloSeccion(doc, y, seccion, 'Evolución mensual de certificaciones')

    const chartX = margin + 10
    const chartW = contentW - 10
    y = leyenda(doc, margin, y + 1, [
      { etiqueta: 'Certificado', color: PDF_C.primary },
      { etiqueta: 'Pagado', color: PDF_C.green },
    ])
    y = graficoBarras(
      doc,
      chartX,
      y,
      chartW - 10,
      34,
      tendenciaMensual.map((t) => ({ etiqueta: mesCorto(t.mes), valor: t.valor })),
      PDF_C.primary,
      undefined,
      tendenciaMensual.map((t) => ({ etiqueta: mesCorto(t.mes), valor: t.pagado })),
      PDF_C.green,
    )
    y += 4
  }

  // ============================================================
  // §7 CERTIFICACIONES DEL EJERCICIO
  // ============================================================
  if (certificaciones.length > 0) {
    seccion += 1
    y = asegurarEspacio(doc, y, 60)
    y = tituloSeccion(doc, y, seccion, `Certificaciones del ejercicio (${certificaciones.length})`)

    const head = esAdmin
      ? [['Mes', 'Fecha', 'Factura', 'Valor cert.', 'Desc. mat.', 'Total', 'Valor calc.', 'Estado']]
      : [['Mes', 'Fecha', 'Factura', 'Valor cert.', 'Desc. mat.', 'Total', 'Estado']]

    const body = certificaciones.map((c) => {
      const row = [
        c.mes,
        formatDate(c.fecha),
        c.numeroFactura ?? '—',
        formatImporte(c.valorCertificado),
        formatImporte(c.descuentoMateriales),
        formatImporte(c.totalFactura),
      ]
      if (esAdmin) {
        row.push(c.valorCalculado !== null ? formatImporte(c.valorCalculado) : '—')
      }
      row.push(c.pagada ? 'Pagada' : 'Pendiente')
      return row
    })

    // Fila de totales
    const totalRow: Array<string | { content: string; styles: Record<string, unknown> }> = [
      '', '', 'TOTALES',
      formatImporte(finanzas.totalCertificadoBruto),
      formatImporte(finanzas.totalDescuentoMateriales),
      formatImporte(finanzas.totalCertificado),
    ]
    if (esAdmin) totalRow.push('')
    totalRow.push('')

    tablaPDF(doc, {
      startY: y,
      head,
      body: [...body, totalRow],
      styles: { fontSize: 7.5, cellPadding: 1.6, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 7.5 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 24 },
        1: { cellWidth: 20 },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right', fontStyle: 'bold', textColor: PDF_C.primary },
        6: { halign: 'right' },
      },
      margin: { left: margin, right: margin },
      // Colorear la columna Estado (verde pagada / ámbar pendiente)
      didParseCell: (data) => {
        const idxEstado = esAdmin ? 7 : 6
        if (data.section === 'body' && data.column.index === idxEstado) {
          data.cell.styles.textColor = String(data.cell.text) === 'Pagada' ? PDF_C.green : PDF_C.amber
        }
      },
    })
    y = finalY(doc) + 4
    y = nota(doc, y, 'Importes en CUP.')

    // Constructor de las certificaciones (nota si es uniforme)
    const constructores = new Set(
      certificaciones.map((c) => c.constructorItem?.nombre).filter(Boolean),
    )
    if (constructores.size === 1) {
      y = nota(doc, y, `Constructor de las certificaciones: ${certificaciones[0].constructorItem?.nombre ?? '—'}.`)
    } else if (constructores.size > 1) {
      y = nota(doc, y, `Certificaciones de ${constructores.size} constructores distintos.`)
    }

    // Observaciones de certificaciones (si hay)
    const conObs = certificaciones.filter((c) => c.observaciones)
    if (conObs.length > 0) {
      y = asegurarEspacio(doc, y, conObs.length * 6 + 8)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.setTextColor(...PDF_C.muted)
      doc.text('Observaciones', margin, y)
      y += 4.5
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      conObs.forEach((c) => {
        y = asegurarEspacio(doc, y, 12)
        doc.setTextColor(...PDF_C.text)
        const lineas = doc.splitTextToSize(
          `• ${c.mes} (${c.numeroFactura ?? 'sin factura'}): ${c.observaciones}`,
          contentW - 2,
        )
        doc.text(lineas, margin + 2, y)
        y += lineas.length * 3.6 + 1.5
      })
      y += 3
    }
  } else {
    seccion += 1
    y = asegurarEspacio(doc, y, 24)
    y = tituloSeccion(doc, y, seccion, 'Certificaciones del ejercicio')
    y = bloqueVacio(doc, y, 'No hay certificaciones registradas para este objeto de obra en el ejercicio.')
  }

  // ============================================================
  // §8 ALMACÉN VINCULADO
  // ============================================================
  seccion += 1
  y = asegurarEspacio(doc, y, 40)
  y = tituloSeccion(doc, y, seccion, 'Almacén vinculado')

  y = filaKPIs(doc, y, [
    { label: 'Vales de salida', value: String(almacen.cantidadVales), color: PDF_C.accent, sub: formatCUP2(almacen.totalVales) },
    { label: 'Ofertas comerciales', value: String(almacen.cantidadOfertas), color: PDF_C.blue },
    { label: 'Facturas comerciales', value: String(almacen.cantidadFacturasComerciales), color: PDF_C.muted },
  ], 18)

  // Detalle de vales (si hay)
  if (almacen.vales.length > 0) {
    y = asegurarEspacio(doc, y, 30)
    tablaPDF(doc, {
      startY: y,
      head: [['Fecha', 'Cliente', 'Materiales', 'Importe', 'Estado']],
      body: almacen.vales.slice(0, 20).map((v) => [
        formatDate(v.fecha),
        v.cliente?.nombre ?? '—',
        String(v.cantidadMateriales),
        formatCUP2(v.totalMateriales),
        v.estado,
      ]),
      styles: { fontSize: 7.5, cellPadding: 1.6, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 7.5 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
      columnStyles: {
        1: { cellWidth: 60 },
        3: { halign: 'right' },
      },
      margin: { left: margin, right: margin },
    })
    y = finalY(doc) + 4
    if (almacen.vales.length > 20) {
      y = nota(doc, y, `Se muestran los 20 vales más recientes de ${almacen.vales.length} registrados.`)
    }
  }

  // ============================================================
  // §9 ADJUNTOS
  // ============================================================
  if (adjuntos.length > 0) {
    seccion += 1
    y = asegurarEspacio(doc, y, 30)
    y = tituloSeccion(doc, y, seccion, `Adjuntos (${adjuntos.length})`)

    tablaPDF(doc, {
      startY: y,
      head: [['Nombre', 'Tipo', 'Tamaño', 'Fecha']],
      body: adjuntos.map((adj) => [
        adj.nombre,
        adj.mimeType === 'application/pdf' ? 'PDF' : 'Imagen',
        formatBytesSimple(adj.tamaño),
        formatDate(adj.createdAt),
      ]),
      styles: { fontSize: 7.5, cellPadding: 1.6, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 7.5 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
      columnStyles: {
        1: { cellWidth: 20, halign: 'center' },
        2: { cellWidth: 22, halign: 'right' },
        3: { cellWidth: 26 },
      },
      margin: { left: margin, right: margin },
    })
    y = finalY(doc) + 6
  }

  // ============================================================
  // PIE CORPORATIVO (todas las páginas)
  // ============================================================
  pieDePagina(doc, {
    informe: 'Informe de Objeto de Obra',
    detalle: `Ejercicio ${objeto.ejercicio.anio}`,
  })

  // Guardar
  const nombreArchivo = `Informe_${objeto.nombre.replace(/\s+/g, '_').substring(0, 40)}_${objeto.ejercicio.anio}.pdf`
  doc.save(nombreArchivo)
}

/** Bytes legibles compactos (local para no importar todo format). */
function formatBytesSimple(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1)
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
}
