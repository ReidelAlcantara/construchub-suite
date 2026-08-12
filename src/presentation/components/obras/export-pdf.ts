// ===================================================================
// GENERADOR DE PDF — Exportar objeto de obra
// ===================================================================
// Genera un PDF moderno y descriptivo con toda la información
// disponible de un objeto de obra:
// - Portada con título y datos del objeto
// - Datos básicos (constructor, contrato, etc.)
// - Valores financieros (contrato inicial, suplementos, total)
// - Resumen financiero (total contratado, certificado, pendiente)
// - Lista de certificaciones
// ===================================================================

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

// === Colores corporativos (RGB) ===
type RGB = [number, number, number]
const C = {
  primary: [124, 58, 237] as RGB,    // violeta
  accent: [6, 182, 212] as RGB,      // cian
  dark: [15, 23, 42] as RGB,        // casi negro
  text: [51, 65, 85] as RGB,         // slate-700
  muted: [100, 116, 139] as RGB,    // slate-500
  light: [241, 245, 249] as RGB,    // slate-100
  white: [255, 255, 255] as RGB,
  green: [34, 197, 94] as RGB,
  red: [239, 68, 68] as RGB,
  blue: [59, 130, 246] as RGB,
}

// === Tipos ===
interface DatosExport {
  objeto: {
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
    valorContratoInicial: number | null
    suplemento1: number | null
    suplemento2: number | null
    suplemento3: number | null
    suplemento4: number | null
    valorTotalContratado: number | null
    totalCertificado: number
    pendientePorFacturar: number | null
  }
  obra: {
    nombre: string
    instalacionHotelera: string
    cadenaHotelera: string
    habitacionesTotales: number
  }
  ejercicioAnio: number | null
  nombreResponsable: string
  certificaciones: Array<{
    fecha: string
    mes: string
    numeroFactura: string | null
    valorCertificado: number
    descuentoMateriales: number
    totalFactura: number
    estado: string
  }>
}

// === Helpers ===
function formatCUP(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' })
}

// === Generador principal ===

export function exportarObjetoPDF(datos: DatosExport) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth() // 210mm
  const pageH = doc.internal.pageSize.getHeight() // 297mm
  const margin = 15
  const contentW = pageW - margin * 2 // 180mm
  let y = 0

  // ============================================================
  // PORTADA / HEADER
  // ============================================================
  y = 0
  // Banda superior con gradiente simulado
  doc.setFillColor(...C.dark)
  doc.rect(0, 0, pageW, 55, 'F')
  // Línea de acento cian
  doc.setFillColor(...C.accent)
  doc.rect(0, 55, pageW, 1.5, 'F')
  // Línea violeta
  doc.setFillColor(...C.primary)
  doc.rect(0, 56.5, pageW, 0.8, 'F')

  // Título principal
  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.text('ConstrucHub', margin, 22)

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...C.accent)
  doc.text('Reporte de Objeto de Obra', margin, 30)

  // Fecha de generación
  doc.setTextColor(...C.muted)
  doc.setFontSize(8)
  doc.text(`Generado: ${new Date().toLocaleString('es-CU')}`, margin, 38)
  doc.text(`Ejercicio: ${datos.ejercicioAnio ?? '—'}`, margin, 43)
  doc.text(`Responsable: ${datos.nombreResponsable}`, margin, 48)

  // Nombre del objeto (esquina derecha)
  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  const nombreObj = doc.splitTextToSize(datos.objeto.nombre, 90)
  doc.text(nombreObj, pageW - margin, 30, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...C.muted)
  doc.text(datos.obra.nombre, pageW - margin, 38, { align: 'right' })
  doc.text(datos.obra.cadenaHotelera, pageW - margin, 43, { align: 'right' })

  y = 70

  // ============================================================
  // SECCIÓN 1: DATOS DE LA OBRA
  // ============================================================
  doc.setTextColor(...C.dark)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text('Datos de la Obra', margin, y)
  y += 2
  // Línea decorativa
  doc.setDrawColor(...C.accent)
  doc.setLineWidth(0.5)
  doc.line(margin, y, margin + 50, y)
  y += 5

  autoTable(doc, {
    startY: y,
    theme: 'striped',
    headStyles: { fillColor: C.primary, textColor: C.white, fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 9, textColor: C.text },
    alternateRowStyles: { fillColor: C.light },
    head: [['Campo', 'Valor']],
    body: [
      ['Obra', datos.obra.nombre],
      ['Instalación Hotelera', datos.obra.instalacionHotelera],
      ['Cadena Hotelera', datos.obra.cadenaHotelera],
      ['Habitaciones Totales', String(datos.obra.habitacionesTotales)],
      ['Ejercicio Contable', String(datos.ejercicioAnio ?? '—')],
    ],
    margin: { left: margin, right: margin },
  })
  y = (doc as any).lastAutoTable.finalY + 10

  // ============================================================
  // SECCIÓN 2: DATOS DEL OBJETO DE OBRA
  // ============================================================
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...C.dark)
  doc.text('Datos del Objeto de Obra', margin, y)
  y += 2
  doc.setDrawColor(...C.accent)
  doc.line(margin, y, margin + 60, y)
  y += 5

  autoTable(doc, {
    startY: y,
    theme: 'striped',
    headStyles: { fillColor: C.primary, textColor: C.white, fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 9, textColor: C.text },
    alternateRowStyles: { fillColor: C.light },
    head: [['Campo', 'Valor']],
    body: [
      ['Nombre del Objeto', datos.objeto.nombre],
      ['Constructor Contratado', datos.objeto.constructorContratado],
      ['Número de Contrato', datos.objeto.numeroContrato],
    ],
    margin: { left: margin, right: margin },
  })
  y = (doc as any).lastAutoTable.finalY + 10

  // ============================================================
  // SECCIÓN 3: VALORES Y SUPLEMENTOS
  // ============================================================
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...C.dark)
  doc.text('Valores y Suplementos (CUP)', margin, y)
  y += 2
  doc.setDrawColor(...C.accent)
  doc.line(margin, y, margin + 65, y)
  y += 5

  autoTable(doc, {
    startY: y,
    theme: 'striped',
    headStyles: { fillColor: C.primary, textColor: C.white, fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 9, textColor: C.text },
    alternateRowStyles: { fillColor: C.light },
    head: [['Concepto', 'Valor (CUP)']],
    body: [
      ['Valor Contrato Inicial', formatCUP(datos.objeto.valorContratoInicial)],
      ['Suplemento 1', formatCUP(datos.objeto.suplemento1)],
      ['Suplemento 2', formatCUP(datos.objeto.suplemento2)],
      ['Suplemento 3', formatCUP(datos.objeto.suplemento3)],
      ['Suplemento 4', formatCUP(datos.objeto.suplemento4)],
    ],
    margin: { left: margin, right: margin },
  })
  y = (doc as any).lastAutoTable.finalY + 10

  // ============================================================
  // SECCIÓN 4: RESUMEN FINANCIERO
  // ============================================================
  // Caja destacada con resumen
  const pendiente = datos.objeto.pendientePorFacturar
  const pendienteColor = pendiente !== null && pendiente >= 0 ? C.blue : C.red

  // Fondo de la caja
  doc.setFillColor(...C.light)
  doc.roundedRect(margin, y, contentW, 35, 3, 3, 'F')
  // Borde izquierdo de color
  doc.setFillColor(...C.accent)
  doc.roundedRect(margin, y, 2, 35, 1, 1, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...C.dark)
  doc.text('Resumen Financiero', margin + 8, y + 8)

  // Tres columnas
  const colW = contentW / 3
  const col1X = margin + 8
  const col2X = margin + colW + 4
  const col3X = margin + colW * 2 + 4

  // Total Contratado
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...C.muted)
  doc.text('TOTAL CONTRATADO', col1X, y + 16)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...C.dark)
  doc.text(formatCUP(datos.objeto.valorTotalContratado), col1X, y + 24)

  // Total Certificado
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...C.muted)
  doc.text('TOTAL CERTIFICADO', col2X, y + 16)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...C.green)
  doc.text(formatCUP(datos.objeto.totalCertificado), col2X, y + 24)

  // Pendiente
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...C.muted)
  doc.text('PENDIENTE POR FACTURAR', col3X, y + 16)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...pendienteColor)
  doc.text(formatCUP(pendiente), col3X, y + 24)

  // Fórmula
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7)
  doc.setTextColor(...C.muted)
  doc.text('Pendiente = Total Contratado - Total Certificado', margin + 8, y + 32)

  y += 45

  // ============================================================
  // SECCIÓN 5: CERTIFICACIONES
  // ============================================================
  if (datos.certificaciones.length > 0) {
    // Verificar si cabe en la página
    if (y > pageH - 60) {
      doc.addPage()
      y = margin
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...C.dark)
    doc.text('Certificaciones de Obra', margin, y)
    y += 2
    doc.setDrawColor(...C.accent)
    doc.line(margin, y, margin + 55, y)
    y += 5

    const certBody = datos.certificaciones.map((c) => [
      formatDate(c.fecha),
      c.mes,
      c.numeroFactura ?? '—',
      formatCUP(c.valorCertificado),
      formatCUP(c.descuentoMateriales),
      formatCUP(c.totalFactura),
      c.estado,
    ])

    autoTable(doc, {
      startY: y,
      theme: 'grid',
      headStyles: { fillColor: C.primary, textColor: C.white, fontSize: 8, fontStyle: 'bold' },
      bodyStyles: { fontSize: 8, textColor: C.text },
      alternateRowStyles: { fillColor: C.light },
      head: [['Fecha', 'Mes', 'Factura', 'Valor Cert.', 'Desc. Mat.', 'Total Fact.', 'Estado']],
      body: certBody,
      margin: { left: margin, right: margin },
      didDrawPage: (data) => {
        // Footer en cada página
        const pageH = doc.internal.pageSize.getHeight()
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.setTextColor(...C.muted)
        doc.text(
          `ConstrucHub · Reporte generado el ${new Date().toLocaleDateString('es-CU')} · Página ${doc.getNumberOfPages()}`,
          pageW / 2,
          pageH - 8,
          { align: 'center' },
        )
      },
    })
  } else {
    if (y > pageH - 30) {
      doc.addPage()
      y = margin
    }
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(10)
    doc.setTextColor(...C.muted)
    doc.text('No hay certificaciones registradas para este objeto de obra.', margin, y + 5)
  }

  // ============================================================
  // FOOTER (primera página si no hubo certificaciones)
  // ============================================================
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...C.muted)
  doc.text(
    `ConstrucHub · Reporte generado el ${new Date().toLocaleDateString('es-CU')}`,
    pageW / 2,
    pageH - 8,
    { align: 'center' },
  )

  // ============================================================
  // GUARDAR
  // ============================================================
  const nombreArchivo = `ConstrucHub_${datos.objeto.nombre.replace(/\s+/g, '_')}_${datos.ejercicioAnio ?? ''}.pdf`
  doc.save(nombreArchivo)
}
