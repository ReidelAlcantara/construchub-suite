// ===================================================================
// API ROUTE: /api/adjuntos
// ===================================================================
// Gestiona archivos adjuntos (PDFs, imágenes) asociados a cualquier
// documento del sistema (facturas comerciales, facturas de servicio,
// vales, ofertas, etc.).
//
// Endpoints:
//   GET  /api/adjuntos?refTipo=FACTURA_COMERCIAL&refId=xxx
//        → lista adjuntos del documento
//
//   POST /api/adjuntos  (multipart/form-data)
//        fields: refTipo, refId, archivo (File)
//        → sube a Cloudinary y guarda metadata en BD
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { adjuntoDocumentoRepository } from '@gestion/data/repositories/adjuntos'
import { subirArchivoCloudinary } from '@gestion/lib/cloudinary'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import { db } from '@gestion/lib/db'
import type { RefAdjunto, TipoAdjunto } from '@suite/modulo-construchub/domain/types'

const REF_VALIDOS: RefAdjunto[] = [
  'VALE_SALIDA',
  'OFERTA_COMERCIAL',
  'FACTURA_COMERCIAL',
  'PRESUPUESTO_OBRA',
  'CERTIFICACION_OBRA',
  'FACTURA_SERVICIO',
]

/**
 * Verifica que el refId existe Y pertenece al ejercicio activo.
 * Devuelve null si OK, o una NextResponse de error si no.
 */
async function verificarRefPerteneceAEjercicio(
  refTipo: RefAdjunto,
  refId: string,
  ejercicioId: string,
): Promise<NextResponse | null> {
  // Consulta por modelo según refTipo. Cada modelo expone findUnique
  // con su propio tipo, así que usamos una consulta tipada por caso.
  let registroEjercicioId: string | null = null
  let existe = false

  switch (refTipo) {
    case 'VALE_SALIDA': {
      const r = await db.valeSalida.findUnique({
        where: { id: refId },
        select: { ejercicioId: true },
      })
      existe = !!r
      registroEjercicioId = r?.ejercicioId ?? null
      break
    }
    case 'OFERTA_COMERCIAL': {
      const r = await db.ofertaComercial.findUnique({
        where: { id: refId },
        select: { ejercicioId: true },
      })
      existe = !!r
      registroEjercicioId = r?.ejercicioId ?? null
      break
    }
    case 'FACTURA_COMERCIAL': {
      const r = await db.facturaComercial.findUnique({
        where: { id: refId },
        select: { ejercicioId: true },
      })
      existe = !!r
      registroEjercicioId = r?.ejercicioId ?? null
      break
    }
    case 'PRESUPUESTO_OBRA': {
      const r = await db.presupuestoObra.findUnique({
        where: { id: refId },
        select: { ejercicioId: true },
      })
      existe = !!r
      registroEjercicioId = r?.ejercicioId ?? null
      break
    }
    case 'CERTIFICACION_OBRA': {
      const r = await db.certificacionObra.findUnique({
        where: { id: refId },
        select: { ejercicioId: true },
      })
      existe = !!r
      registroEjercicioId = r?.ejercicioId ?? null
      break
    }
    case 'FACTURA_SERVICIO': {
      const r = await db.facturaServicio.findUnique({
        where: { id: refId },
        select: { ejercicioId: true },
      })
      existe = !!r
      registroEjercicioId = r?.ejercicioId ?? null
      break
    }
  }

  if (!existe) {
    return NextResponse.json(
      { error: `No se encontró el documento referenciado (${refTipo})` },
      { status: 404 },
    )
  }
  if (registroEjercicioId !== ejercicioId) {
    return NextResponse.json(
      {
        error:
          'El documento referenciado no pertenece al ejercicio contable ' +
          'activo. No se puede adjuntar el archivo.',
      },
      { status: 403 },
    )
  }
  return null
}

const TAMANIO_MAX = 10 * 1024 * 1024 // 10 MB

const MIME_PERMITIDOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]

const CARPETA_POR_REF: Record<RefAdjunto, string> = {
  VALE_SALIDA: 'construchub/vales',
  OFERTA_COMERCIAL: 'construchub/ofertas',
  FACTURA_COMERCIAL: 'construchub/facturas-comerciales',
  PRESUPUESTO_OBRA: 'construchub/presupuestos',
  CERTIFICACION_OBRA: 'construchub/certificaciones',
  FACTURA_SERVICIO: 'construchub/facturas-servicio',
}

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }
    const { searchParams } = new URL(request.url)
    const refTipo = searchParams.get('refTipo') as RefAdjunto | null
    const refId = searchParams.get('refId')

    if (!refTipo || !REF_VALIDOS.includes(refTipo)) {
      return NextResponse.json({ error: 'refTipo inválido' }, { status: 400 })
    }
    if (!refId) {
      return NextResponse.json({ error: 'refId requerido' }, { status: 400 })
    }

    // SEC-02: el documento referenciado debe pertenecer al ejercicio
    // activo (aislamiento por año contable, también en lecturas).
    if (!sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin ejercicio contable activo' }, { status: 400 })
    }
    const refErrorLectura = await verificarRefPerteneceAEjercicio(
      refTipo,
      refId,
      sesion.ejercicioId,
    )
    if (refErrorLectura) return refErrorLectura

    const adjuntos = await adjuntoDocumentoRepository.listarPorReferencia(refTipo, refId)
    return NextResponse.json({ adjuntos })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }
    if (!sesion.ejercicioId) {
      return NextResponse.json(
        { error: 'Sin ejercicio contable activo' },
        { status: 400 },
      )
    }

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const formData = await request.formData()
    const refTipo = formData.get('refTipo') as RefAdjunto | null
    const refId = formData.get('refId') as string | null
    const archivo = formData.get('archivo') as File | null

    if (!refTipo || !REF_VALIDOS.includes(refTipo)) {
      return NextResponse.json({ error: 'refTipo inválido' }, { status: 400 })
    }
    if (!refId) {
      return NextResponse.json({ error: 'refId requerido' }, { status: 400 })
    }

    // === VALIDACIÓN DE PERTENENCIA AL EJERCICIO ACTIVO ===
    // Evita que un usuario adjunte archivos a documentos de otros años.
    const refError = await verificarRefPerteneceAEjercicio(
      refTipo,
      refId,
      sesion.ejercicioId,
    )
    if (refError) return refError

    if (!archivo || !(archivo instanceof File)) {
      return NextResponse.json({ error: 'Archivo requerido' }, { status: 400 })
    }
    if (!MIME_PERMITIDOS.includes(archivo.type)) {
      return NextResponse.json(
        { error: `Tipo MIME no permitido: ${archivo.type}. Permitidos: PDF, JPEG, PNG, WebP, GIF` },
        { status: 400 },
      )
    }
    if (archivo.size > TAMANIO_MAX) {
      return NextResponse.json(
        { error: `El archivo excede el tamaño máximo de ${TAMANIO_MAX / 1024 / 1024} MB` },
        { status: 400 },
      )
    }

    // Leer buffer del archivo
    const buffer = Buffer.from(await archivo.arrayBuffer())

    // Subir a Cloudinary
    const resultado = await subirArchivoCloudinary({
      buffer,
      nombre: archivo.name,
      mimeType: archivo.type,
      carpeta: CARPETA_POR_REF[refTipo],
    })

    // Guardar metadata en BD
    const tipo: TipoAdjunto = archivo.type === 'application/pdf' ? 'PDF' : 'IMAGEN'
    const nuevo = await adjuntoDocumentoRepository.crear({
      tipo,
      refTipo,
      refId,
      url: resultado.url,
      nombre: archivo.name,
      tamaño: resultado.tamaño,
      mimeType: archivo.type,
      publicId: resultado.publicId,
      usuarioId: sesion.usuarioId,
    })

    // v1.40.0/v1.41.0: adjuntar el escáner de una certificación o de un
    // vale cuenta como edición del mismo → refresca su sello «Última
    // edición».
    if (refTipo === 'CERTIFICACION_OBRA') {
      await db.certificacionObra
        .update({
          where: { id: refId },
          data: {
            ultimaEdicionUsuarioId: sesion.usuarioId,
            ultimaEdicionEn: new Date(),
          },
        })
        .catch(() => {
          // Silencioso: el sello es informativo, jamás rompe la subida.
        })
    } else if (refTipo === 'VALE_SALIDA') {
      await db.valeSalida
        .update({
          where: { id: refId },
          data: {
            ultimaEdicionUsuarioId: sesion.usuarioId,
            ultimaEdicionEn: new Date(),
          },
        })
        .catch(() => {
          // Silencioso: el sello es informativo, jamás rompe la subida.
        })
    }

    return NextResponse.json({ adjunto: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al subir archivo'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
