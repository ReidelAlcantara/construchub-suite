// ===================================================================
// GENERADOR DE PDF — Cartas Límites por Especialidad de un Objeto
// ===================================================================
// Genera un PDF con todas las cartas límites del objeto:
//   - Portada con título y datos del objeto
//   - Por cada especialidad: tabla de partidas con totales
//   - Resumen general al final con totales por especialidad
// ===================================================================

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { CartaLimiteDTO } from '@/data/repositories/cartas-limites'

// === Colores corporativos (RGB) ===
type RGB = [number, number, number]
const C = {
  primary: [124, 58, 237] as RGB,
  accent: [6, 182, 212] as RGB,
  dark: [15, 23, 42] as RGB,
  text: [51, 65, 85] as RGB,
  muted: [100, 116, 139] as RGB,
  light: [241, 245, 249] as RGB,
  white: [255, 255, 255] as RGB,
  amber: [245, 158, 11] as RGB,
  green: [34, 197, 94] as RGB,
}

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

function formatCUP(n: number): string {
  return new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n) + ' CUP'
}

function formatCantidad(n: number): string {
  return new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(n)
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
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 14
  let y = 20

  // === PORTADA / HEADER ===
  doc.setFillColor(...C.primary)
  doc.rect(0, 0, pageWidth, 30, 'F')

  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('Cartas Límites por Especialidad', margin, 14)

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text('Normativa: NC 1134:2012 · Resolución 153/2025 MICONS', margin, 22)

  y = 40
  doc.setTextColor(...C.dark)
  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.text(nombreObjeto, margin, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...C.muted)
  doc.text(`Obra: ${nombreObra}`, margin, y)
  y += 5
  doc.text(
    `Cartas: ${cartas.length} · Generado: ${new Date().toLocaleDateString('es-CU')}`,
    margin,
    y,
  )
  y += 8

  // === RESUMEN POR ESPECIALIDAD ===
  if (cartas.length > 0) {
    doc.setTextColor(...C.dark)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text('Resumen por especialidad', margin, y)
    y += 4

    const totalGeneral = cartas.reduce(
      (s, c) => s + c.valorTotalCalculado,
      0,
    )

    autoTable(doc, {
      startY: y,
      head: [['Especialidad', 'Código', 'Moneda', 'Valor Total']],
      body: cartas.map((c) => [
        ESP_LABELS[c.especialidad] ?? c.especialidad,
        c.codigo,
        c.moneda,
        formatCUP(c.valorTotalCalculado),
      ]),
      foot: [
        [
          { content: 'TOTAL GENERAL', colSpan: 3, styles: { halign: 'right' } },
          formatCUP(totalGeneral),
        ],
      ],
      theme: 'striped',
      headStyles: { fillColor: C.primary, fontSize: 9 },
      footStyles: { fillColor: C.dark, fontSize: 9, fontStyle: 'bold' },
      bodyStyles: { fontSize: 9 },
      margin: { left: margin, right: margin },
    })
    // @ts-expect-error - autoTable añade finalY al doc
    y = doc.lastAutoTable.finalY + 10
  }

  // === DETALLE POR CARTA ===
  for (const carta of cartas) {
    if (y > pageHeight - 40) {
      doc.addPage()
      y = 20
    }

    doc.setTextColor(...C.dark)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(
      `${ESP_LABELS[carta.especialidad] ?? carta.especialidad} — ${carta.codigo}`,
      margin,
      y,
    )
    y += 5

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...C.muted)
    doc.text(carta.titulo, margin, y)
    y += 4
    if (carta.normaReferencia) {
      doc.text(`Norma: ${carta.normaReferencia} · Moneda: ${carta.moneda}`, margin, y)
      y += 4
    }
    if (carta.elaboradoPor || carta.aprobadoPor) {
      const partes: string[] = []
      if (carta.elaboradoPor) partes.push(`Elaboró: ${carta.elaboradoPor}`)
      if (carta.aprobadoPor) partes.push(`Aprobó: ${carta.aprobadoPor}`)
      doc.text(partes.join(' · '), margin, y)
      y += 4
    }
    y += 2

    // Tabla de partidas
    if (carta.items.length > 0) {
      autoTable(doc, {
        startY: y,
        head: [['Código', 'Descripción', 'Und.', 'Cant.', 'Precio', 'Total']],
        body: carta.items.map((it) => [
          it.codigo,
          it.descripcion,
          it.unidad,
          formatCantidad(it.cantidad),
          formatCUP(it.precioUnit),
          formatCUP(it.valorTotal),
        ]),
        foot: [
          [
            { content: 'TOTAL', colSpan: 5, styles: { halign: 'right' } },
            formatCUP(carta.valorTotalCalculado),
          ],
        ],
        theme: 'striped',
        headStyles: { fillColor: C.amber, fontSize: 8 },
        footStyles: { fillColor: C.dark, fontSize: 8, fontStyle: 'bold' },
        bodyStyles: { fontSize: 8 },
        columnStyles: {
          0: { cellWidth: 18 },
          3: { halign: 'right', cellWidth: 20 },
          4: { halign: 'right', cellWidth: 24 },
          5: { halign: 'right', cellWidth: 26 },
        },
        margin: { left: margin, right: margin },
      })
      // @ts-expect-error - autoTable añade finalY al doc
      y = doc.lastAutoTable.finalY + 10
    } else {
      doc.setTextColor(...C.muted)
      doc.setFontSize(9)
      doc.text('(Esta carta no tiene partidas registradas)', margin, y)
      y += 8
    }
  }

  // === PIE DE PÁGINA en cada página ===
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    doc.text(
      `ConstrucHub · Generado el ${new Date().toLocaleString('es-CU')}`,
      margin,
      pageHeight - 8,
    )
    doc.text(
      `Página ${i} de ${pageCount}`,
      pageWidth - margin - 20,
      pageHeight - 8,
    )
  }

  // Descargar
  const fecha = new Date().toISOString().slice(0, 10)
  doc.save(`cartas-limites-${nombreObjeto.slice(0, 30)}-${fecha}.pdf`)
}
