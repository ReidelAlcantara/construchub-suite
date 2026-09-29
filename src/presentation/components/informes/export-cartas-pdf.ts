// ===================================================================
// GENERADOR DE PDF — Cartas Límites por Especialidad de un Objeto
// ===================================================================
// PDF ejecutivo construido sobre el kit de diseño compartido:
//   - Cabecera de marca + datos del objeto y la obra
//   - §1 Resumen por especialidad: código, moneda, fecha de emisión,
//     partidas, valor declarado y valor calculado, con total general
//   - §2+ Detalle de cada carta: cabecera con norma, moneda, fecha
//     de emisión, elaboró/aprobó, estado y observaciones + tabla de
//     partidas con totales
//   - Importes con la moneda de cada carta (CUP/USD)
//   - Pie corporativo con paginación
//   Normativa: NC 1134:2012 · Resolución 153/2025 MICONS
// ===================================================================

import jsPDF from 'jspdf'
import type { CartaLimiteDTO } from '@/data/repositories/cartas-limites'
import {
  PDF_C, metricasPagina, cabeceraPDF, pieDePagina, tituloSeccion,
  asegurarEspacio, tablaPDF, finalY, bloqueVacio, nota, formatMoneda,
} from '@/presentation/components/compartidos/pdf-kit'
import { formatCantidad, formatFechaUTC as formatDate } from '@/lib/format'

const ESP_LABELS: Record<string, string> = {
  ARQUITECTURA: 'Arquitectura',
  ESTRUCTURAL: 'Estructural',
  ELECTRICA: 'Eléctrica',
  HIDROSANITARIA: 'Hidrosanitaria',
  CLIMATIZACION: 'Climatización',
  VENTILACION: 'Ventilación',
  COMUNICACIONES: 'Comunicaciones',
  GAS: 'Gas',
  URBANISMO: 'Urbanismo',
  ESPECIAL: 'Especial',
}

interface ExportarCartasPDFParams {
  cartas: CartaLimiteDTO[]
  nombreObjeto: string
  nombreObra: string
}

export async function exportarCartasLimitesPDF({
  cartas,
  nombreObjeto,
  nombreObra,
}: ExportarCartasPDFParams): Promise<void> {
  const doc = new jsPDF('p', 'mm', 'a4')
  const { margin, contentW } = metricasPagina(doc)
  let y = 0
  let seccion = 0

  // ============================================================
  // CABECERA DE MARCA
  // ============================================================
  y = cabeceraPDF(doc, {
    titulo: 'Cartas Límites por Especialidad',
    subtitulo: `${cartas.length} carta(s) · Normativa: NC 1134:2012 · Res. 153/2025 MICONS`,
    meta: [
      `Emitido: ${formatDate(new Date().toISOString())}`,
      `Objeto: ${nombreObjeto}`,
      `Obra: ${nombreObra}`,
    ],
  })

  // ============================================================
  // §1 RESUMEN POR ESPECIALIDAD
  // ============================================================
  if (cartas.length > 0) {
    seccion += 1
    y = tituloSeccion(doc, y, seccion, 'Resumen por especialidad')

    const totalGeneral = cartas.reduce((s, c) => s + c.valorTotalCalculado, 0)
    const totalDeclarado = cartas.reduce((s, c) => s + (c.valorTotal ?? 0), 0)

    tablaPDF(doc, {
      startY: y,
      head: [['Especialidad', 'Código', 'Moneda', 'Emisión', 'Partidas', 'Valor declarado', 'Valor calculado']],
      body: cartas.map((c) => [
        ESP_LABELS[c.especialidad] ?? c.especialidad,
        c.codigo,
        c.moneda,
        c.fechaEmision ? formatDate(c.fechaEmision) : '—',
        String(c.items.length),
        c.valorTotal !== null ? formatMoneda(c.valorTotal, c.moneda) : '—',
        formatMoneda(c.valorTotalCalculado, c.moneda),
      ]),
      foot: [[
        { content: 'TOTAL GENERAL', colSpan: 5, styles: { halign: 'right' } },
        formatMoneda(totalDeclarado, cartas[0]?.moneda),
        formatMoneda(totalGeneral, cartas[0]?.moneda),
      ]],
      styles: { fontSize: 7.5, cellPadding: 1.6, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.15 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 7.5 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 38 },
        1: { cellWidth: 24 },
        2: { cellWidth: 16, halign: 'center' },
        3: { cellWidth: 22 },
        4: { halign: 'center' },
        5: { halign: 'right' },
        6: { halign: 'right', fontStyle: 'bold', textColor: PDF_C.primary },
      },
      margin: { left: margin, right: margin },
    })
    y = finalY(doc) + 8

    if (totalDeclarado > 0 && Math.abs(totalDeclarado - totalGeneral) > 0.01) {
      y = nota(doc, y, 'El valor declarado difiere del calculado a partir de las partidas: el sistema totaliza los ítems registrados de cada carta.')
    }
  }

  // ============================================================
  // §2+ DETALLE POR CARTA
  // ============================================================
  for (const carta of cartas) {
    seccion += 1
    y = asegurarEspacio(doc, y, 70)
    y = tituloSeccion(doc, y, seccion, `${ESP_LABELS[carta.especialidad] ?? carta.especialidad} — ${carta.codigo}`)

    // Ficha de la carta (tabla de metadatos a dos columnas)
    const filasMeta: Array<Array<string>> = []
    if (carta.titulo) filasMeta.push(['Título', carta.titulo])
    filasMeta.push(['Norma de referencia', carta.normaReferencia || '—'])
    filasMeta.push(['Moneda', carta.moneda])
    if (carta.fechaEmision) filasMeta.push(['Fecha de emisión', formatDate(carta.fechaEmision)])
    if (carta.elaboradoPor || carta.aprobadoPor) {
      filasMeta.push([
        'Elaboró / Aprobó',
        `${carta.elaboradoPor ?? '—'} / ${carta.aprobadoPor ?? '—'}`,
      ])
    }
    if (carta.estado) filasMeta.push(['Estado', carta.estado])

    tablaPDF(doc, {
      startY: y,
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 1.7, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.12 },
      headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 8, fontStyle: 'bold', cellPadding: 2 },
      alternateRowStyles: { fillColor: PDF_C.lighter },
      footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
      body: filasMeta.map(([k, v]) => [k, v]),
      columnStyles: {
        0: { fontStyle: 'bold', textColor: PDF_C.muted, cellWidth: 45 },
        1: { textColor: PDF_C.text, cellWidth: 135 },
      },
      margin: { left: margin, right: margin },
    })
    y = finalY(doc) + 4

    if (carta.observaciones) {
      y = nota(doc, y, `Observaciones: ${carta.observaciones}`)
    }

    // Tabla de partidas
    if (carta.items.length > 0) {
      y = asegurarEspacio(doc, y, 40)
      tablaPDF(doc, {
        startY: y,
        head: [['Código', 'Descripción', 'Und.', 'Cant.', 'Precio', 'Total']],
        body: carta.items.map((it) => [
          it.codigo,
          it.descripcion,
          it.unidad,
          formatCantidad(it.cantidad),
          formatMoneda(it.precioUnit, carta.moneda),
          formatMoneda(it.valorTotal, carta.moneda),
        ]),
        foot: [[
          { content: 'TOTAL DE LA CARTA', colSpan: 5, styles: { halign: 'right' } },
          formatMoneda(carta.valorTotalCalculado, carta.moneda),
        ]],
        styles: { fontSize: 7, cellPadding: 1.4, textColor: PDF_C.text, lineColor: PDF_C.line, lineWidth: 0.12 },
        headStyles: { fillColor: PDF_C.primary, textColor: PDF_C.white, fontSize: 7 },
        alternateRowStyles: { fillColor: PDF_C.lighter },
        footStyles: { fillColor: PDF_C.light, textColor: PDF_C.dark, fontStyle: 'bold', cellPadding: 2 },
        columnStyles: {
          0: { cellWidth: 20 },
          3: { halign: 'right', cellWidth: 18 },
          4: { halign: 'right', cellWidth: 24 },
          5: { halign: 'right', cellWidth: 26, fontStyle: 'bold', textColor: PDF_C.primary },
        },
        margin: { left: margin, right: margin },
      })
      y = finalY(doc) + 8
    } else {
      y = bloqueVacio(doc, y, '(Esta carta no tiene partidas registradas)')
    }
  }

  if (cartas.length === 0) {
    seccion += 1
    y = tituloSeccion(doc, y, seccion, 'Resumen por especialidad')
    y = bloqueVacio(doc, y, 'No hay cartas límites registradas para este objeto de obra.')
  }

  // ============================================================
  // PIE CORPORATIVO
  // ============================================================
  pieDePagina(doc, {
    informe: 'Cartas Límites por Especialidad',
  })

  // Descargar
  const fecha = new Date().toISOString().slice(0, 10)
  doc.save(`cartas-limites-${nombreObjeto.slice(0, 30)}-${fecha}.pdf`)
}
