// ===================================================================
// API ROUTE: /api/expedientes/[id]/ofertas/[ofertaId]
// ===================================================================
// PATCH: actualiza una Solicitud de Oferta — cambia su estado
//       (EN_EVALUACION / ACEPTADA / NEGATIVA), edita datos y
//       reemplaza el documento anexo. Al ACEPTAR puede propagar el
//       constructor al ObjetoObra (vínculo licitación → contrato).
//       Regla: solo UNA oferta ACEPTADA por expediente.
// DELETE: elimina la oferta (y su documento de Cloudinary).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { expedienteRepository } from '@gestion/data/repositories/expedientes'
import { objetoObraRepository } from '@gestion/data/repositories'
import { subirArchivoCloudinary, eliminarArchivoCloudinary } from '@gestion/lib/cloudinary'
import { urlAnexoValida, ERROR_URL_ANEXO } from '@gestion/lib/validar-url-anexo'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'
import type { EstadoOferta } from '@suite/modulo-construchub/domain/types'

const MIME_PERMITIDOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]
const TAMANIO_MAX = 10 * 1024 * 1024 // 10 MB

/** Valida que la oferta pertenezca al expediente indicado (SEC-02). */
async function ofertaPerteneceAExpediente(ofertaId: string, expedienteId: string) {
  const oferta = await db.solicitudOferta.findUnique({
    where: { id: ofertaId },
    select: { expedienteId: true, docPublicId: true },
  })
  return oferta && oferta.expedienteId === expedienteId ? oferta : null
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; ofertaId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }
    const ejercicioAbierto = await requerirEjercicioAbierto(sesion)
    if (ejercicioAbierto) return ejercicioAbierto

    const { id: expedienteId, ofertaId } = await params
    // SEC-02: el expediente debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('expedienteObra', expedienteId, sesion)
    if (!check.ok) return check.response

    const oferta = await ofertaPerteneceAExpediente(ofertaId, expedienteId)
    if (!oferta) {
      return NextResponse.json({ error: 'Oferta no encontrada' }, { status: 404 })
    }

    const contentType = request.headers.get('content-type') ?? ''
    const input: Record<string, unknown> = {}

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      const estado = formData.get('estado') as string | null
      if (estado) input.estado = estado as EstadoOferta
      const fSol = formData.get('fechaSolicitud') as string | null
      if (fSol !== null) input.fechaSolicitud = fSol ? new Date(fSol) : null
      const fOfer = formData.get('fechaOferta') as string | null
      if (fOfer !== null) input.fechaOferta = fOfer ? new Date(fOfer) : null
      const valor = formData.get('valorOfertado') as string | null
      if (valor !== null) input.valorOfertado = valor ? Number(valor) : null
      const plazo = formData.get('plazoOfertado') as string | null
      if (plazo !== null) input.plazoOfertado = plazo ? Number(plazo) : null
      const obs = formData.get('observaciones') as string | null
      if (obs !== null) input.observaciones = obs.trim() || null
      const propagar = formData.get('propagarConstructor') as string | null
      input.propagarConstructor = propagar === 'true' || propagar === 'on'

      const archivo = formData.get('archivo') as File | null
      if (archivo && archivo instanceof File && archivo.size > 0) {
        if (!MIME_PERMITIDOS.includes(archivo.type)) {
          return NextResponse.json(
            { error: `Tipo no permitido: ${archivo.type}. Use PDF, JPEG, PNG o WebP.` },
            { status: 400 },
          )
        }
        if (archivo.size > TAMANIO_MAX) {
          return NextResponse.json(
            { error: `Archivo demasiado grande (máx ${TAMANIO_MAX / 1024 / 1024} MB)` },
            { status: 400 },
          )
        }
        const buffer = Buffer.from(await archivo.arrayBuffer())
        const resultado = await subirArchivoCloudinary({
          buffer,
          nombre: archivo.name,
          mimeType: archivo.type,
          carpeta: 'construchub/expedientes/ofertas',
        })
        input.docUrl = resultado.url
        input.docNombre = archivo.name
        input.docPublicId = resultado.publicId
      }
    } else {
      const body = await request.json()
      if (body.estado !== undefined) input.estado = body.estado
      if (body.fechaSolicitud !== undefined) {
        input.fechaSolicitud = body.fechaSolicitud ? new Date(body.fechaSolicitud) : null
      }
      if (body.fechaOferta !== undefined) {
        input.fechaOferta = body.fechaOferta ? new Date(body.fechaOferta) : null
      }
      if (body.valorOfertado !== undefined) {
        input.valorOfertado = body.valorOfertado != null ? Number(body.valorOfertado) : null
      }
      if (body.plazoOfertado !== undefined) {
        input.plazoOfertado = body.plazoOfertado != null ? Number(body.plazoOfertado) : null
      }
      if (body.observaciones !== undefined) input.observaciones = body.observaciones
      if (body.propagarConstructor !== undefined) {
        input.propagarConstructor = body.propagarConstructor === true
      }
      // v1.43.2: subida directa del cliente — el archivo ya está en
      // Cloudinary; solo se registra la URL resultante.
      if (body.docUrl !== undefined) input.docUrl = body.docUrl
      if (body.docNombre !== undefined) input.docNombre = body.docNombre
      if (body.docPublicId !== undefined) input.docPublicId = body.docPublicId
    }

    // v1.43.2: la URL por JSON (subida directa) debe ser de Cloudinary.
    if (!urlAnexoValida((input.docUrl as string | null | undefined) ?? null)) {
      return NextResponse.json({ error: ERROR_URL_ANEXO }, { status: 400 })
    }

    const resultado = await expedienteRepository.actualizarOferta(ofertaId, input)
    if (!resultado.ok) {
      return NextResponse.json({ error: resultado.error }, { status: 409 })
    }

    // v1.40.0: sello «Última edición» — quien evalúa/edita/acepta ofertas.
    await expedienteRepository.registrarUltimaEdicion(expedienteId, sesion.usuarioId)
    // Si la oferta aceptada propagó el constructor al objeto de obra,
    // el sello del objeto (v1.39.0) también se refresca.
    if (input.estado === 'ACEPTADA' && input.propagarConstructor) {
      const exp = await expedienteRepository.obtenerPorId(expedienteId)
      if (exp) {
        await objetoObraRepository.registrarUltimaEdicion(exp.objetoObraId, sesion.usuarioId)
      }
    }

    return NextResponse.json({ oferta: resultado.oferta })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar oferta'
    console.error('[API] Error al actualizar oferta:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; ofertaId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }
    const { id: expedienteId, ofertaId } = await params
    // SEC-02: el expediente debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('expedienteObra', expedienteId, sesion)
    if (!check.ok) return check.response

    const oferta = await ofertaPerteneceAExpediente(ofertaId, expedienteId)
    if (!oferta) {
      return NextResponse.json({ error: 'Oferta no encontrada' }, { status: 404 })
    }

    await expedienteRepository.eliminarOferta(ofertaId)
    // Eliminar el documento de Cloudinary (si existe)
    if (oferta.docPublicId) {
      try {
        await eliminarArchivoCloudinary(oferta.docPublicId)
      } catch (e) {
        console.warn('[API] No se pudo eliminar el archivo de la oferta en Cloudinary')
      }
    }
    // v1.40.0: sello «Última edición» — quien elimina ofertas.
    await expedienteRepository.registrarUltimaEdicion(expedienteId, sesion.usuarioId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ error: 'Error al eliminar oferta' }, { status: 400 })
  }
}
