// ===================================================================
// GENERADOR DE PDF — Expediente de Obra (módulo Expedientes, v1.35.0)
// ===================================================================
// EXPEDIENTE IMPRESO del objeto de obra: el espejo en papel del
// expediente digital. Contiene:
//   - Cabecera de marca + datos del objeto/obra/constructor/inversionista
//   - Estado de CONFORMACIÓN por fases del proceso inversionista
//     (checklist con estado de cada requisito y su marco normativo)
//   - Fase 1: solicitudes de oferta (licitación) con estados y
//     COMPARACIÓN LADO A LADO (v1.37.0): matriz constructor contra
//     constructor con mejor precio y menor plazo destacados
//   - Fase 2: contrato y dictámenes técnicos (aprobatorios/negativos)
//   - Fase 3: representantes designados, acta de inicio y Libro de
//     Obra (Res. 742/2000 MICONS) con sus anotaciones
//   - Fase 4: certificaciones y actas (revisión, trabajos ocultos,
//     paralización)
//   - Fase 5: actas de terminación y entrega al explotador
//   - Inventario completo de documentos anexos (con su URL de
//     Cloudinary para descargar el original)
//   - GALERÍA DE MINIATURAS (v1.37.0/v1.38.0): todos los anexos del
//     expediente (ofertas, contrato, dictámenes, actas,
//     representantes, libro de obra) embebidos como miniaturas en el
//     PDF — las imágenes se cargan de Cloudinary en versión reducida
//     (w_480, JPEG) y los PDF subidos desde v1.38.0 muestran su
//     PRIMERA PÁGINA (transformación pg_1 de Cloudinary) — para
//     verificar visualmente la documentación sin abrir la app
//   - Pie corporativo con paginación
// ===================================================================

import jsPDF from 'jspdf'
import {
  PDF_C, metricasPagina, cabeceraPDF, pieDePagina, tituloSeccion,
  asegurarEspacio, tablaPDF, finalY, bloqueVacio, nota, formatCUP2,
} from '@/presentation/components/compartidos/pdf-kit'
import { formatFechaUTC as formatDate } from '@/lib/format'
import { urlMiniaturaAnexo } from '@/lib/miniaturas'
import type { ExpedienteDetalladoData } from '@/presentation/viewmodels/expedientes.viewmodel'
import type { ExpedienteItem } from '@/presentation/viewmodels/expedientes.viewmodel'
import {
  calcularConformacionExpediente,
  compararOfertas,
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

// ===================================================================
// v1.37.0 — MINIATURAS DE ANEXOS (carga previa a la generación)
// ===================================================================

/** Un anexo del expediente representable en la galería del PDF. */
interface AdjuntoGaleria {
  id: string
  url: string
  nombre: string
  subtitulo: string
  esPdf: boolean
}

/** Miniatura lista para embeber (dataURL + dimensiones naturales). */
interface Miniatura {
  dataUrl: string
  formato: 'JPEG' | 'PNG'
  w: number
  h: number
}

/** Máximo de miniaturas embebidas (evita PDFs gigantes). */
const MAX_MINIATURAS_PDF = 48

/**
 * Detecta si un anexo es PDF: por nombre de archivo, por extensión
 * de la URL o porque Cloudinary lo subió como recurso raw (los PDF
 * subidos antes de v1.38.0 van a raw/upload; desde v1.38.0 los PDF
 * van a image/upload y son transformables — miniatura 1ª página).
 */
function esAnexoPdf(nombre: string | null | undefined, url: string): boolean {
  const n = (nombre ?? '').toLowerCase()
  if (n.endsWith('.pdf')) return true
  const u = url.toLowerCase().split('?')[0]
  if (u.endsWith('.pdf')) return true
  return u.includes('/raw/upload/')
}

/**
 * v1.37.0/v1.38.0 — URL de miniatura de Cloudinary: versión reducida
 * (w_480, limitada, JPEG auto-calidad) para imágenes, y PRIMERA
 * PÁGINA (pg_1, f_jpg) para los PDF subidos como recurso image
 * (v1.38.0+). Los PDF antiguos (raw) y las URLs externas devuelven
 * null → icono vectorial de documento.
 */
function urlMiniatura(nombre: string | null | undefined, url: string): string | null {
  return urlMiniaturaAnexo(url, 480, nombre)
}

/** Descarga una imagen y la convierte a dataURL (null si falla). */
async function descargarComoDataUrl(url: string, timeoutMs = 12000): Promise<string | null> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' })
    clearTimeout(timer)
    if (!res.ok) return null
    const blob = await res.blob()
    if (!blob.type.startsWith('image/')) return null
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

/** Mide el tamaño natural de una imagen a partir de su dataURL. */
function medirImagen(dataUrl: string): Promise<{ w: number; h: number } | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight })
    img.onerror = () => resolve(null)
    img.src = dataUrl
  })
}

/**
 * Recolecta TODOS los anexos del expediente para la galería:
 * ofertas de la licitación, contrato, documentos de la conformación,
 * representantes y anotaciones del libro de obra.
 */
function recolectarAnexos({ expediente }: DatosExpedientePDF): AdjuntoGaleria[] {
  const anexos: AdjuntoGaleria[] = []

  // 1) Ofertas de la licitación (Fase 1)
  for (const o of expediente.solicitudesOferta) {
    if (!o.docUrl) continue
    anexos.push({
      id: `oferta-${o.id}`,
      url: o.docUrl,
      nombre: o.docNombre ?? `Oferta — ${o.constructorNombre}`,
      subtitulo: `Solicitud de Oferta · ${o.constructorNombre} · ${etiquetaEstadoOferta(o.estado)}`,
      esPdf: esAnexoPdf(o.docNombre, o.docUrl),
    })
  }

  // 2) Contrato de ejecución (Fase 2)
  if (expediente.conDocUrl) {
    anexos.push({
      id: 'contrato',
      url: expediente.conDocUrl,
      nombre: expediente.conDocNombre ?? 'Contrato de ejecución de obra',
      subtitulo: 'Contrato de Ejecución de Obra',
      esPdf: esAnexoPdf(expediente.conDocNombre, expediente.conDocUrl),
    })
  }

  // 3) Documentos de la conformación (ordenados por fecha)
  const docs = expediente.documentos
    .filter((d) => d.url)
    .slice()
    .sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime())
  for (const d of docs) {
    anexos.push({
      id: `doc-${d.id}`,
      url: d.url!,
      nombre: d.nombreArchivo ?? d.titulo,
      subtitulo: `${etiquetaTipoDocumento(d.tipo)} · ${formatDate(d.fecha)}`,
      esPdf: esAnexoPdf(d.nombreArchivo, d.url!),
    })
  }

  // 4) Representantes designados (Fase 3)
  for (const r of expediente.representantesDesignados) {
    if (!r.docUrl) continue
    anexos.push({
      id: `rep-${r.id}`,
      url: r.docUrl,
      nombre: r.docNombre ?? `Designación — ${r.representanteNombre}`,
      subtitulo: `Representante (${etiquetaRolRepresentante(r.rol)}) · ${r.representanteNombre}`,
      esPdf: esAnexoPdf(r.docNombre, r.docUrl),
    })
  }

  // 5) Anotaciones del Libro de Obra (Fase 3)
  for (const a of expediente.anotacionesLibroObra) {
    if (!a.adjuntoUrl) continue
    anexos.push({
      id: `libro-${a.id}`,
      url: a.adjuntoUrl,
      nombre: a.adjuntoNombre ?? `Folio ${a.folio}`,
      subtitulo: `Libro de Obra · Folio ${a.folio} · ${formatDate(a.fecha)}`,
      esPdf: esAnexoPdf(a.adjuntoNombre, a.adjuntoUrl),
    })
  }

  return anexos
}

/**
 * Carga las miniaturas de los anexos (concurrencia 6, timeout
 * individual, fallos silenciosos: esos anexos pasan a marcador de
 * posición). Desde v1.38.0 incluye también los PDF transformables
 * (los subidos como image/upload): se pide la PRIMERA PÁGINA como
 * JPEG (pg_1) y, si Cloudinary la sirve, entra en la galería como
 * una miniatura más. Devuelve mapa id → Miniatura.
 */
async function cargarMiniaturas(
  anexos: AdjuntoGaleria[],
): Promise<Map<string, Miniatura>> {
  // v1.38.0: imágenes + PDFs con URL de miniatura (image/upload)
  const visibles = anexos.slice(0, MAX_MINIATURAS_PDF)
  const cargables = visibles.filter(
    (a) => !a.esPdf || urlMiniatura(a.nombre, a.url) != null,
  )
  const mapa = new Map<string, Miniatura>()
  const CONCURRENCIA = 6
  for (let i = 0; i < cargables.length; i += CONCURRENCIA) {
    const lote = cargables.slice(i, i + CONCURRENCIA)
    const resultados = await Promise.all(
      lote.map(async (a) => {
        const url = a.esPdf ? urlMiniatura(a.nombre, a.url)! : urlMiniatura(a.nombre, a.url) ?? a.url
        const dataUrl = await descargarComoDataUrl(url)
        if (!dataUrl) return null
        const dims = await medirImagen(dataUrl)
        if (!dims || dims.w === 0 || dims.h === 0) return null
        const prefijo = dataUrl.slice(0, 30).toLowerCase()
        const formato: 'JPEG' | 'PNG' = prefijo.includes('image/png') ? 'PNG' : 'JPEG'
        if (!prefijo.includes('image/jpeg') && !prefijo.includes('image/png')) return null
        return { id: a.id, miniatura: { dataUrl, formato, w: dims.w, h: dims.h } }
      }),
    )
    for (const r of resultados) {
      if (r) mapa.set(r.id, r.miniatura)
    }
  }
  return mapa
}

export function generarPDFExpediente(
  { detallado, expediente }: DatosExpedientePDF,
  miniaturas: Map<string, Miniatura> = new Map(),
): jsPDF {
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

  // --- v1.37.0: COMPARACIÓN DE OFERTAS LADO A LADO (matriz) ---
  if (ofertas.length >= 2) {
    const cmp = compararOfertas(
      ofertas.map((o) => ({
        id: o.id,
        estado: o.estado,
        valorOfertado: o.valorOfertado,
        plazoOfertado: o.plazoOfertado,
      })),
    )
    y = asegurarEspacio(doc, y, 40)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(...PDF_C.dark)
    doc.text('Comparación de ofertas (lado a lado)', margin, y)
    y += 4.5

    const truncar = (s: string, n: number) =>
      s.length > n ? s.slice(0, n - 1) + '…' : s
    const celdaResto = contentW - 34
    tablaPDF(doc, {
      startY: y,
      head: [
        ['Criterio', ...ofertas.map((o) => truncar(o.constructorNombre, 18))],
      ],
      body: [
        [
          'Estado',
          ...ofertas.map((o) => {
            const c = cmp.porId[o.id]
            const etiqueta = etiquetaEstadoOferta(o.estado)
            return c?.esMejorValor && o.estado !== 'ACEPTADA'
              ? `${etiqueta} · mejor precio`
              : etiqueta
          }),
        ],
        [
          'Valor ofertado',
          ...ofertas.map((o) => {
            const c = cmp.porId[o.id]
            const v = o.valorOfertado != null ? formatCUP2(o.valorOfertado) : '—'
            return c?.esMejorValor ? `${v} *` : v
          }),
        ],
        [
          'Δ vs. mejor precio',
          ...ofertas.map((o) => {
            const c = cmp.porId[o.id]
            if (c?.esMejorValor) return 'mejor precio'
            if (c?.deltaValor == null) return '—'
            return `+${formatCUP2(c.deltaValor)}${c.deltaValorPct != null ? ` (+${c.deltaValorPct}%)` : ''}`
          }),
        ],
        [
          'Plazo ofertado',
          ...ofertas.map((o) => {
            const c = cmp.porId[o.id]
            const p = o.plazoOfertado != null ? `${o.plazoOfertado} días` : '—'
            return c?.esMejorPlazo ? `${p} *` : p
          }),
        ],
        [
          'Δ vs. menor plazo',
          ...ofertas.map((o) => {
            const c = cmp.porId[o.id]
            if (c?.esMejorPlazo) return 'menor plazo'
            if (c?.deltaPlazo == null) return '—'
            return `+${c.deltaPlazo} días`
          }),
        ],
        [
          'Fechas (sol. → ofer.)',
          ...ofertas.map((o) => {
            const fs = o.fechaSolicitud ? formatDate(o.fechaSolicitud) : '—'
            const fo = o.fechaOferta ? formatDate(o.fechaOferta) : '—'
            return `${fs} → ${fo}`
          }),
        ],
        [
          'Documento anexo',
          ...ofertas.map((o) => (o.docNombre ? truncar(o.docNombre, 20) : 'Sin anexo')),
        ],
      ],
      columnStyles: {
        0: { cellWidth: 34, fontStyle: 'bold' },
        ...Object.fromEntries(
          ofertas.map((_, i) => [i + 1, { cellWidth: celdaResto / ofertas.length }]),
        ),
      },
      styles: { fontSize: 6.5, cellPadding: 1.4 },
      headStyles: { fontSize: 6.5 },
    })
    y = finalY(doc) + 3
    const partesNota: string[] = ['* mejor precio / menor plazo de la licitación.']
    if (cmp.ahorroPotencial != null && cmp.ahorroPotencial > 0) {
      partesNota.push(
        `Ahorro potencial entre la más cara y la más económica: ${formatCUP2(cmp.ahorroPotencial)}` +
          (cmp.ahorroPotencialPct != null ? ` (${cmp.ahorroPotencialPct}%)` : '') +
          '. La selección final corresponde al inversionista.',
      )
    }
    y = nota(doc, y, partesNota.join(' '))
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

  // ===================== GALERÍA DE MINIATURAS (v1.37.0) =====================
  const anexosGaleria = recolectarAnexos({ detallado, expediente })
  if (anexosGaleria.length > 0) {
    y = tituloSeccion(doc, y, 9, 'Galería de Anexos (Miniaturas)')
    y = nota(
      doc,
      y,
      'Miniaturas de los anexos del expediente para su verificación visual: las imágenes se ' +
        'embeben en versión reducida y los PDF muestran su primera página (si el archivo fue ' +
        'subido a partir de la v1.38.0); el original completo se descarga desde la aplicación.',
    )
    y += 1
    y = dibujarGaleriaMiniaturas(doc, y, anexosGaleria, miniaturas)
    const restantes = anexosGaleria.length - Math.min(anexosGaleria.length, MAX_MINIATURAS_PDF)
    if (restantes > 0) {
      y = nota(
        doc,
        y,
        `Se muestran las primeras ${MAX_MINIATURAS_PDF} miniaturas; ${restantes} anexo(s) adicional(es) están disponibles en la aplicación.`,
      )
    }
  }

  // ===================== PIE =====================
  pieDePagina(doc, {
    informe: 'Expediente de Obra',
    detalle: `Ejercicio ${anio} · ${detallado.objeto.nombre}`,
  })

  return doc
}

// ===================================================================
// v1.37.0 — DIBUJO DE LA GALERÍA DE MINIATURAS
// ===================================================================

/**
 * Rejilla de miniaturas: 4 celdas por fila (marco suave, imagen
 * centrada con su proporción natural, pie con nombre y tipo).
 * Los anexos PDF llevan un icono vectorial de documento.
 * Devuelve la Y tras la última fila.
 */
function dibujarGaleriaMiniaturas(
  doc: jsPDF,
  y: number,
  anexos: AdjuntoGaleria[],
  miniaturas: Map<string, Miniatura>,
): number {
  const { margin, contentW } = metricasPagina(doc)
  const porFila = 4
  const gap = 2.5
  const celdaW = (contentW - gap * (porFila - 1)) / porFila
  const imgMaxW = celdaW - 3
  const imgMaxH = 27
  const pieH = 9
  const celdaH = imgMaxH + pieH + 3

  const visibles = anexos.slice(0, MAX_MINIATURAS_PDF)
  for (let i = 0; i < visibles.length; i += porFila) {
    const fila = visibles.slice(i, i + porFila)
    y = asegurarEspacio(doc, y, celdaH + 2)

    fila.forEach((anexo, j) => {
      const x = margin + j * (celdaW + gap)

      // Marco de la celda
      doc.setFillColor(...PDF_C.lighter)
      doc.setDrawColor(...PDF_C.line)
      doc.setLineWidth(0.2)
      doc.roundedRect(x, y, celdaW, celdaH, 1.5, 1.5, 'FD')

      const mini = miniaturas.get(anexo.id)
      if (mini) {
        // Imagen centrada, proporción natural
        const escala = Math.min(imgMaxW / mini.w, imgMaxH / mini.h)
        const w = mini.w * escala
        const h = mini.h * escala
        const cx = x + celdaW / 2
        const cy = y + 1.5 + imgMaxH / 2
        try {
          doc.addImage(mini.dataUrl, mini.formato, cx - w / 2, cy - h / 2, w, h)
        } catch {
          dibujarIconoPdf(doc, x + celdaW / 2, y + 1.5 + imgMaxH / 2)
        }
      } else {
        // Anexo PDF (o imagen no cargada): icono vectorial de documento
        dibujarIconoPdf(doc, x + celdaW / 2, y + 1.5 + imgMaxH / 2)
      }

      // Pie: nombre + subtítulo (una línea cada uno, truncado)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(5.5)
      doc.setTextColor(...PDF_C.dark)
      const nombre = truncarTexto(doc, anexo.nombre, celdaW - 4)
      doc.text(nombre, x + 2, y + celdaH - 5.4)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(5)
      doc.setTextColor(...PDF_C.muted)
      const sub = truncarTexto(doc, anexo.subtitulo, celdaW - 4)
      doc.text(sub, x + 2, y + celdaH - 2.2)
    })

    y += celdaH + gap
  }
  return y
}

/** Icono vectorial de documento PDF (hoja con esquina doblada). */
function dibujarIconoPdf(doc: jsPDF, cx: number, cy: number): void {
  const w = 13
  const h = 16
  doc.setFillColor(...PDF_C.white)
  doc.setDrawColor(...PDF_C.muted)
  doc.setLineWidth(0.3)
  doc.rect(cx - w / 2, cy - h / 2, w, h, 'FD')
  // Esquina doblada (triángulo)
  const pl = 4
  const xD = cx + w / 2 - pl
  const yT = cy - h / 2
  doc.setFillColor(...PDF_C.light)
  doc.setDrawColor(...PDF_C.muted)
  doc.moveTo(xD, yT)
  doc.lineTo(cx + w / 2, yT + pl)
  doc.lineTo(xD, yT + pl)
  doc.close()
  doc.fill()
  doc.line(xD, yT, cx + w / 2, yT + pl)
  doc.line(cx + w / 2, yT + pl, xD, yT + pl)
  // Etiqueta PDF
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.5)
  doc.setTextColor(...PDF_C.red)
  doc.text('PDF', cx, cy + 3.4, { align: 'center' })
}

/** Trunca un texto para que quepa en un ancho (con elipsis). */
function truncarTexto(doc: jsPDF, texto: string, anchoMax: number): string {
  let t = texto
  while (doc.getTextWidth(t) > anchoMax && t.length > 1) {
    t = t.slice(0, -1)
  }
  return t === texto ? t : t.slice(0, -1) + '…'
}

/**
 * v1.38.0: genera el PDF del expediente y lo devuelve como BLOB
 * (sin descargarlo) para que la UI pueda PREVISUALIZARLO en un
 * modal antes de guardarlo. Carga primero las miniaturas de los
 * anexos (imágenes + primera página de los PDF transformables).
 */
export async function generarBlobExpediente(
  datos: DatosExpedientePDF,
): Promise<{ blob: Blob; nombre: string }> {
  const anexos = recolectarAnexos(datos)
  const miniaturas = await cargarMiniaturas(anexos)
  const doc = generarPDFExpediente(datos, miniaturas)
  const blob = doc.output('blob') as Blob
  return { blob, nombre: `Expediente_${detalladoNombre(datos)}.pdf` }
}

/**
 * Descarga un blob ya generado como archivo (mismo mecanismo que
 * jsPDF doc.save). Reutilizado por la PREVISUALIZACIÓN para no
 * regenerar el PDF al confirmar la descarga.
 */
export function descargarBlobArchivo(blob: Blob, nombre: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/**
 * v1.37.0/v1.38.0: genera y descarga el expediente impreso. ASÍNCRONA:
 * primero carga las miniaturas de los anexos (imágenes de Cloudinary
 * en versión reducida + primera página de los PDF transformables,
 * concurrencia limitada y fallos tolerantes) y después compone el
 * PDF completo con la galería embebida.
 */
export async function descargarPDFExpediente(datos: DatosExpedientePDF): Promise<void> {
  const { blob, nombre } = await generarBlobExpediente(datos)
  descargarBlobArchivo(blob, nombre)
}

function detalladoNombre({ detallado }: DatosExpedientePDF): string {
  // Nombre de archivo seguro: objeto + obra
  const seguro = (s: string) => s.replaceAll(' ', '_').replace(/[^\w\-]/g, '').slice(0, 40)
  return `${seguro(detallado.objeto.nombre)}_${seguro(detallado.objeto.obra.nombre)}`
}

/** Reexportación para uso en la UI del catálogo de fases. */
export { FASES_EXPEDIENTE }
