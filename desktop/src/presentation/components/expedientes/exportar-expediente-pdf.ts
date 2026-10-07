// ===================================================================
// GENERADOR DE PDF — Expediente de Obra (módulo Expedientes, v1.35.0)
// ===================================================================
// EXPEDIENTE IMPRESO del objeto de obra: el espejo en papel del
// expediente digital. Contiene:
//   - Cabecera de marca + datos del objeto/obra/constructor/inversionista
//   - Estado de CONFORMACIÓN por fases del proceso inversionista
//     (checklist con estado de cada requisito y su marco normativo)
//   - Fase 1: solicitudes de oferta (licitación) con estados
//   - Fase 2: contrato y dictámenes técnicos (aprobatorios/negativos)
//   - Fase 3: representantes designados, acta de inicio y Libro de
//     Obra (Res. 742/2000 MICONS) con sus anotaciones
//   - Fase 4: certificaciones y actas (revisión, trabajos ocultos,
//     paralización)
//   - Fase 5: actas de terminación y entrega al explotador
//   - Inventario completo de documentos anexos (con su URL de
//     Cloudinary para descargar el original)
//   - Pie corporativo con paginación
// ===================================================================

import jsPDF from 'jspdf'
import {
  PDF_C, metricasPagina, cabeceraPDF, pieDePagina, tituloSeccion,
  asegurarEspacio, tablaPDF, finalY, bloqueVacio, nota, formatCUP2,
} from '@/presentation/components/compartidos/pdf-kit'
import { formatFechaUTC as formatDate } from '@/lib/format'
import type { ExpedienteDetalladoData } from '@/presentation/viewmodels/expedientes.viewmodel'
import type { ExpedienteItem } from '@/presentation/viewmodels/expedientes.viewmodel'
import {
  calcularConformacionExpediente,
  MARCO_LEGAL_LIBRO_OBRA,
  etiquetaEstadoOferta,
  etiquetaRolRepresentante,
  etiquetaTipoDocumento,
  FASES_EXPEDIENTE,
} from '@/domain/expediente-obra'

// === Datos de entrada ===
export interface DatosExpedientePDF {
  detallado: ExpedienteDetalladoData
  expediente: ExpedienteItem
}

export function generarPDFExpediente({ detallado, expediente }: DatosExpedientePDF): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const { contentW, margin } = metricasPagina(doc)

  // ===================== CABECERA =====================
  const anio = detallado.objeto.ejercicioAnio
  let y = cabeceraPDF(doc, {
    titulo: 'Expediente de Obra',
    subtitulo: `${detallado.objeto.obra.nombre} · Ejercicio ${anio}`,
    meta: [
      `Objeto: ${detallado.objeto.nombre}`,
      `Constructor: ${detallado.objeto.constructorContratado} · Contrato ${detallado.objeto.numeroContrato}`,
      `Generado: ${formatDate(new Date().toISOString())}`,
    ],
  })

  // ===================== IDENTIFICACIÓN =====================
  y = tituloSeccion(doc, y, 1, 'Identificación del Expediente')
  tablaPDF(doc, {
    startY: y,
    head: [['Dato', 'Valor']],
    body: [
      ['Objeto de obra', detallado.objeto.nombre],
      ['Obra', detallado.objeto.obra.nombre],
      ['Instalación hotelera', detallado.objeto.obra.instalacionHotelera],
      ['Cadena hotelera (explotador)', detallado.objeto.obra.cadenaHotelera],
      ['Constructor contratado', `${detallado.objeto.constructorContratado}${detallado.objeto.constructorNit ? ` · NIT ${detallado.objeto.constructorNit}` : ''}`],
      ['Entidad inversionista', `${detallado.objeto.entidadInversionistaNombre ?? '—'}${detallado.objeto.entidadInversionistaNit ? ` · NIT ${detallado.objeto.entidadInversionistaNit}` : ''}`],
      ['No. de contrato', detallado.objeto.numeroContrato],
      ['Valor total contratado', formatCUP2(detallado.finanzas.valorTotalContratado)],
      ['Total certificado', formatCUP2(detallado.finanzas.totalCertificado)],
      ['Estado del expediente', expediente.estado],
      ['Fecha de apertura', formatDate(expediente.fechaApertura)],
      ['Responsable', detallado.objeto.nombreResponsable],
    ],
    columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' }, 1: { cellWidth: contentW - 55 } },
  })
  y = finalY(doc) + 6

  // ===================== CONFORMACIÓN =====================
  // v1.36.0: sin solicitud de servicio (es la Solicitud de Oferta, F1)
  const conformacion = calcularConformacionExpediente({
    ofertas: expediente.solicitudesOferta.map((o) => ({ id: o.id, estado: o.estado })),
    comunicaciones: {
      aceptacion: expediente.documentos.some((d) => d.tipo === 'COMUNICACION_ACEPTACION_OFERTA'),
      negaciones: expediente.documentos.filter(
        (d) => d.tipo === 'COMUNICACION_NEGACION_OFERTA',
      ).length,
    },
    contratoFirmado: !!expediente.conFechaFirma,
    dictamenes: expediente.documentos
      .filter((d) => d.tipo === 'DICTAMEN_TECNICO')
      .map((d) => ({ resultado: d.resultado })),
    representantes: {
      inversionista: expediente.representantesDesignados.some((r) => r.rol === 'INVERSIONISTA'),
      constructor: expediente.representantesDesignados.some((r) => r.rol === 'CONSTRUCTOR'),
    },
    actaInicioRegistrada: expediente.documentos.some((d) => d.tipo === 'ACTA_INICIO'),
    anotacionesLibroObra: expediente.anotacionesLibroObra.length,
    certificaciones: detallado.certificaciones.length,
    actasRevisionCertificacion: expediente.documentos.filter(
      (d) => d.tipo === 'ACTA_REVISION_CERTIFICACION',
    ).length,
    actasTrabajosOcultos: expediente.documentos.filter(
      (d) => d.tipo === 'ACTA_TRABAJOS_OCULTOS',
    ).length,
    actasParalizacion: expediente.documentos.filter((d) => d.tipo === 'ACTA_PARALIZACION').length,
    actaTerminacionObra: expediente.documentos.some((d) => d.tipo === 'ACTA_TERMINACION_OBRA'),
    actaEntregaExplotador: expediente.documentos.some((d) => d.tipo === 'ACTA_ENTREGA_EXPLOTADOR'),
  })

  y = tituloSeccion(doc, y, 2, `Conformación del Expediente — ${conformacion.porcentaje}%`)
  nota(
    doc,
    y,
    `Requisitos obligatorios completos: ${conformacion.obligatoriosCompletos} de ${conformacion.obligatoriosTotal}. ` +
      'Estructurado según el proceso inversionista cubano (Decreto 327/2014).',
  )
  y += 8

  const simbolo = (estado: string) =>
    estado === 'COMPLETO' ? 'OK' : estado === 'PARCIAL' ? '···' : '—'

  for (const fase of conformacion.fases) {
    y = asegurarEspacio(doc, y, 30)
    // Encabezado de fase
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(...PDF_C.primary)
    doc.text(fase.titulo, margin, y)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...PDF_C.muted)
    doc.text(
      `${simbolo(fase.estado)} · ${fase.legalRef}`,
      margin,
      y + 3.8,
    )
    y += 7

    tablaPDF(doc, {
      startY: y,
      head: [['Requisito', 'Estado', 'Detalle']],
      body: fase.requisitos.map((r) => [
        r.titulo,
        simbolo(r.estado),
        r.detalle ?? '',
      ]),
      columnStyles: {
        0: { cellWidth: 62, fontStyle: 'bold' },
        1: { cellWidth: 14, halign: 'center' },
        2: { cellWidth: contentW - 76 },
      },
      styles: { fontSize: 7 },
      headStyles: { fontSize: 7 },
    })
    y = finalY(doc) + 5
  }

  // ===================== FASE 1: OFERTAS =====================
  const ofertas = expediente.solicitudesOferta
  y = tituloSeccion(doc, y, 3, 'Fase 1 — Solicitudes de Oferta (Licitación)')
  if (ofertas.length === 0) {
    y = bloqueVacio(doc, y, 'Sin solicitudes de oferta registradas')
  } else {
    tablaPDF(doc, {
      startY: y,
      head: [['Constructor', 'Estado', 'Valor ofertado', 'Plazo', 'Documento']],
      body: ofertas.map((o) => [
        `${o.constructorNombre}${o.constructorNit ? ` · NIT ${o.constructorNit}` : ''}`,
        etiquetaEstadoOferta(o.estado),
        o.valorOfertado != null ? formatCUP2(o.valorOfertado) : '—',
        o.plazoOfertado != null ? `${o.plazoOfertado} días` : '—',
        o.docNombre ?? 'Sin anexo',
      ]),
      columnStyles: {
        0: { cellWidth: 55 },
        1: { cellWidth: 22 },
        2: { cellWidth: 28 },
        3: { cellWidth: 18 },
        4: { cellWidth: contentW - 123 },
      },
    })
    y = finalY(doc) + 4
  }
  const comunicaciones = expediente.documentos.filter(
    (d) =>
      d.tipo === 'COMUNICACION_ACEPTACION_OFERTA' || d.tipo === 'COMUNICACION_NEGACION_OFERTA',
  )
  if (comunicaciones.length > 0) {
    y = nota(doc, y, `Comunicaciones del inversionista: ${comunicaciones.length} (aceptaciones y negaciones sobre las ofertas presentadas).`)
  }

  // ===================== FASE 2: CONTRATO Y DICTÁMENES =====================
  y = tituloSeccion(doc, y, 4, 'Fase 2 — Contrato y Dictámenes Técnicos')
  if (expediente.conFechaFirma) {
    tablaPDF(doc, {
      startY: y,
      head: [['Dato', 'Valor']],
      body: [
        ['Fecha de firma', formatDate(expediente.conFechaFirma)],
        ['Constructor contratado', `${detallado.objeto.constructorContratado}${detallado.objeto.constructorNit ? ` · NIT ${detallado.objeto.constructorNit}` : ''}`],
        ['No. de contrato', detallado.objeto.numeroContrato],
        ['Valor del contrato', formatCUP2(detallado.finanzas.valorTotalContratado)],
        ['Inicio del plazo', detallado.objeto.fechaInicio ? formatDate(detallado.objeto.fechaInicio) : '—'],
        ['Fin del plazo', detallado.objeto.fechaFin ? formatDate(detallado.objeto.fechaFin) : '—'],
        ['Contrato anexo', expediente.conDocNombre ?? 'Sin anexo'],
      ],
      columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' }, 1: { cellWidth: contentW - 55 } },
    })
    y = finalY(doc) + 3
    y = nota(
      doc,
      y,
      'Valor y plazo del contrato: los MISMOS registrados en el objeto de obra ' +
        '(contrato inicial + suplementos, módulo Obras) — vinculados, sin duplicar datos.',
    )
  } else {
    y = bloqueVacio(doc, y, 'Contrato de ejecución de obra sin registrar')
  }

  const dictamenes = expediente.documentos.filter((d) => d.tipo === 'DICTAMEN_TECNICO')
  if (dictamenes.length > 0) {
    tablaPDF(doc, {
      startY: y,
      head: [['Dictamen', 'No.', 'Fecha', 'Resultado']],
      body: dictamenes.map((d) => [
        d.titulo,
        d.numero ?? '—',
        formatDate(d.fecha),
        d.resultado === 'APROBATORIO' ? 'APROBATORIO' : 'NEGATIVO',
      ]),
      columnStyles: {
        0: { cellWidth: 62 },
        1: { cellWidth: 16 },
        2: { cellWidth: 26 },
        3: { cellWidth: contentW - 104 },
      },
    })
    y = finalY(doc) + 5
  }

  // ===================== FASE 3: REPRESENTANTES + LIBRO DE OBRA =====================
  y = tituloSeccion(doc, y, 5, 'Fase 3 — Representantes, Inicio y Libro de Obra')
  const representantes = expediente.representantesDesignados
  if (representantes.length === 0) {
    y = bloqueVacio(doc, y, 'Sin representantes designados')
  } else {
    tablaPDF(doc, {
      startY: y,
      head: [['Rol', 'Entidad', 'Representante', 'Cargo', 'Fecha']],
      body: representantes.map((r) => [
        etiquetaRolRepresentante(r.rol),
        r.entidadNombre,
        r.representanteNombre,
        r.cargo ?? '—',
        r.fechaDesignacion ? formatDate(r.fechaDesignacion) : '—',
      ]),
      columnStyles: {
        0: { cellWidth: 24, fontStyle: 'bold' },
        1: { cellWidth: 45 },
        2: { cellWidth: 38 },
        3: { cellWidth: 30 },
        4: { cellWidth: contentW - 137 },
      },
    })
    y = finalY(doc) + 5
  }

  // Libro de obra
  const anotaciones = expediente.anotacionesLibroObra
  y = nota(
    doc,
    y,
    `${MARCO_LEGAL_LIBRO_OBRA.resolucion} — ${MARCO_LEGAL_LIBRO_OBRA.titulo} (${MARCO_LEGAL_LIBRO_OBRA.gaceta}).`,
  )
  if (anotaciones.length === 0) {
    y = bloqueVacio(doc, y, 'Libro de obra sin anotaciones')
  } else {
    tablaPDF(doc, {
      startY: y,
      head: [['Folio', 'Fecha', 'Anotación', 'Realizada por']],
      body: anotaciones.map((a) => [
        String(a.folio),
        formatDate(a.fecha),
        a.descripcion.length > 90 ? a.descripcion.slice(0, 87) + '...' : a.descripcion,
        a.realizadaPorNombre,
      ]),
      columnStyles: {
        0: { cellWidth: 12 },
        1: { cellWidth: 22 },
        2: { cellWidth: contentW - 82 },
        3: { cellWidth: 48 },
      },
      styles: { fontSize: 7 },
      headStyles: { fontSize: 7 },
    })
    y = finalY(doc) + 5
  }

  // ===================== FASE 4: CERTIFICACIONES Y ACTAS =====================
  y = tituloSeccion(doc, y, 6, 'Fase 4 — Certificaciones y Actas de Ejecución')
  const certificaciones = detallado.certificaciones
  if (certificaciones.length === 0) {
    y = bloqueVacio(doc, y, 'Sin certificaciones de obra registradas')
  } else {
    tablaPDF(doc, {
      startY: y,
      head: [['Mes', 'Factura', 'Constructor', 'Valor certificado', 'Total factura', 'Estado']],
      body: certificaciones.map((c) => [
        c.mes,
        c.numeroFactura ?? '—',
        c.constructorNombre ?? '—',
        formatCUP2(c.valorCertificado),
        formatCUP2(c.totalFactura),
        c.pagada ? 'Pagada' : 'Pendiente',
      ]),
      columnStyles: {
        0: { cellWidth: 26 },
        1: { cellWidth: 22 },
        2: { cellWidth: 40 },
        3: { cellWidth: 28 },
        4: { cellWidth: 28 },
        5: { cellWidth: contentW - 144 },
      },
      styles: { fontSize: 7 },
      headStyles: { fontSize: 7 },
    })
    y = finalY(doc) + 5
  }

  const actasEjecucion = expediente.documentos.filter(
    (d) =>
      d.tipo === 'ACTA_TRABAJOS_OCULTOS' ||
      d.tipo === 'ACTA_PARALIZACION' ||
      d.tipo === 'ACTA_REVISION_CERTIFICACION',
  )
  if (actasEjecucion.length > 0) {
    tablaPDF(doc, {
      startY: y,
      head: [['Acta', 'Tipo', 'Fecha', 'Resultado']],
      body: actasEjecucion.map((d) => [
        d.titulo,
        etiquetaTipoDocumento(d.tipo),
        formatDate(d.fecha),
        d.resultado === 'APROBATORIO'
          ? 'Aprobatoria'
          : d.resultado === 'NEGATIVO'
            ? 'Negativa'
            : '—',
      ]),
      columnStyles: {
        0: { cellWidth: 52 },
        1: { cellWidth: 48 },
        2: { cellWidth: 26 },
        3: { cellWidth: contentW - 126 },
      },
      styles: { fontSize: 7 },
      headStyles: { fontSize: 7 },
    })
    y = finalY(doc) + 5
  }

  // ===================== FASE 5: TERMINACIÓN Y ENTREGA =====================
  y = tituloSeccion(doc, y, 7, 'Fase 5 — Terminación y Entrega')
  const actasFin = expediente.documentos.filter(
    (d) => d.tipo === 'ACTA_TERMINACION_OBRA' || d.tipo === 'ACTA_ENTREGA_EXPLOTADOR',
  )
  if (actasFin.length === 0) {
    y = bloqueVacio(doc, y, 'Sin actas de terminación ni de entrega al explotador')
  } else {
    tablaPDF(doc, {
      startY: y,
      head: [['Acta', 'Tipo', 'Fecha', 'Documento']],
      body: actasFin.map((d) => [
        d.titulo,
        etiquetaTipoDocumento(d.tipo),
        formatDate(d.fecha),
        d.nombreArchivo ?? 'Sin anexo',
      ]),
      columnStyles: {
        0: { cellWidth: 50 },
        1: { cellWidth: 52 },
        2: { cellWidth: 26 },
        3: { cellWidth: contentW - 128 },
      },
      styles: { fontSize: 7 },
      headStyles: { fontSize: 7 },
    })
    y = finalY(doc) + 5
  }

  // ===================== INVENTARIO DE DOCUMENTOS =====================
  y = tituloSeccion(doc, y, 8, 'Inventario de Documentos Anexos')
  if (expediente.documentos.length === 0) {
    y = bloqueVacio(doc, y, 'Sin documentos anexos registrados')
  } else {
    tablaPDF(doc, {
      startY: y,
      head: [['#', 'Documento', 'Tipo', 'Fecha', 'Anexo digital']],
      body: expediente.documentos
        .slice()
        .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime())
        .map((d, i) => [
          String(i + 1),
          d.titulo,
          etiquetaTipoDocumento(d.tipo),
          formatDate(d.fecha),
          d.url ? 'Sí (digital)' : 'No',
        ]),
      columnStyles: {
        0: { cellWidth: 10 },
        1: { cellWidth: 56 },
        2: { cellWidth: 44 },
        3: { cellWidth: 24 },
        4: { cellWidth: contentW - 134 },
      },
      styles: { fontSize: 7 },
      headStyles: { fontSize: 7 },
    })
    y = finalY(doc) + 4
    y = nota(
      doc,
      y,
      'Los archivos digitales (PDF/foto) de cada documento están disponibles en la aplicación, en el expediente del objeto de obra.',
    )
  }

  // ===================== PIE =====================
  pieDePagina(doc, {
    informe: 'Expediente de Obra',
    detalle: `Ejercicio ${anio} · ${detallado.objeto.nombre}`,
  })

  return doc
}

export function descargarPDFExpediente(datos: DatosExpedientePDF): void {
  const doc = generarPDFExpediente(datos)
  const nombre = `Expediente_${detalladoNombre(datos)}.pdf`
  doc.save(nombre)
}

function detalladoNombre({ detallado }: DatosExpedientePDF): string {
  // Nombre de archivo seguro: objeto + obra
  const seguro = (s: string) => s.replaceAll(' ', '_').replace(/[^\w\-]/g, '').slice(0, 40)
  return `${seguro(detallado.objeto.nombre)}_${seguro(detallado.objeto.obra.nombre)}`
}

/** Reexportación para uso en la UI del catálogo de fases. */
export { FASES_EXPEDIENTE }
