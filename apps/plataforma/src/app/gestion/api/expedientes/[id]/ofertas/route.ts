// ===================================================================
// API ROUTE: POST /api/expedientes/[id]/ofertas
// ===================================================================
// Crea una Solicitud de Oferta presentada a un constructor (Fase 1
// del expediente: licitación). El inversionista presenta la solicitud
// a un mínimo de 3 constructores; cada oferta se anexa como imagen o
// PDF y el inversionista selecciona UNA (el resto quedan NEGATIVAS).
// El constructor se vincula con Configuración (tipo CONSTRUCTOR).
// Acepta multipart/form-data (con archivo → Cloudinary) o JSON.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { expedienteRepository } from '@gestion/data/repositories/expedientes'
import { subirArchivoCloudinary } from '@gestion/lib/cloudinary'
import { urlAnexoValida, ERROR_URL_ANEXO } from '@gestion/lib/validar-url-anexo'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import { validarPertenenciaEjercicio } from '@gestion/infraestructura/auth/authorization'

const MIME_PERMITIDOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]
const TAMANIO_MAX = 10 * 1024 * 1024 // 10 MB

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }
    const ejercicioAbierto = await requerirEjercicioAbierto(sesion)
    if (ejercicioAbierto) return ejercicioAbierto

    const { id: expedienteId } = await params
    // SEC-02: el expediente debe pertenecer al ejercicio de la sesión
    const check = await validarPertenenciaEjercicio('expedienteObra', expedienteId, sesion)
    if (!check.ok) return check.response

    const contentType = request.headers.get('content-type') ?? ''

    let constructorItemId: string | null = null
    let constructorNombre: string | undefined
    let constructorNit: string | null = null
    let fechaSolicitud: Date | null = null
    let fechaOferta: Date | null = null
    let valorOfertado: number | null = null
    let plazoOfertado: number | null = null
    let observaciones: string | null = null
    let docUrl: string | null = null
    let docNombre: string | null = null
    let docPublicId: string | null = null

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      constructorItemId = (formData.get('constructorItemId') as string | null) || null
      constructorNombre = (formData.get('constructorNombre') as string | null) ?? undefined
      const nit = formData.get('constructorNit') as string | null
      constructorNit = nit?.trim() || null
      const fSol = formData.get('fechaSolicitud') as string | null
      fechaSolicitud = fSol ? new Date(fSol) : null
      const fOfer = formData.get('fechaOferta') as string | null
      fechaOferta = fOfer ? new Date(fOfer) : null
      const valor = formData.get('valorOfertado') as string | null
      valorOfertado = valor ? Number(valor) : null
      const plazo = formData.get('plazoOfertado') as string | null
      plazoOfertado = plazo ? Number(plazo) : null
      const obs = formData.get('observaciones') as string | null
      observaciones = obs?.trim() || null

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
        docUrl = resultado.url
        docNombre = archivo.name
        docPublicId = resultado.publicId
      }
    } else {
      const body = await request.json()
      constructorItemId = body.constructorItemId ?? null
      constructorNombre = body.constructorNombre
      constructorNit = body.constructorNit ?? null
      fechaSolicitud = body.fechaSolicitud ? new Date(body.fechaSolicitud) : null
      fechaOferta = body.fechaOferta ? new Date(body.fechaOferta) : null
      valorOfertado = body.valorOfertado != null ? Number(body.valorOfertado) : null
      plazoOfertado = body.plazoOfertado != null ? Number(body.plazoOfertado) : null
      observaciones = body.observaciones ?? null
      // v1.43.2: subida directa del cliente — el archivo ya está en
      // Cloudinary; solo se registra la URL resultante.
      docUrl = body.docUrl ?? null
      docNombre = body.docNombre ?? null
      docPublicId = body.docPublicId ?? null
    }

    // v1.43.2: la URL por JSON (subida directa) debe ser de Cloudinary.
    if (!urlAnexoValida(docUrl)) {
      return NextResponse.json({ error: ERROR_URL_ANEXO }, { status: 400 })
    }

    if (!constructorNombre?.trim()) {
      return NextResponse.json(
        { error: 'El constructor es obligatorio' },
        { status: 400 },
      )
    }
    if (valorOfertado != null && (Number.isNaN(valorOfertado) || valorOfertado < 0)) {
      return NextResponse.json({ error: 'Valor ofertado inválido' }, { status: 400 })
    }

    const oferta = await expedienteRepository.crearOferta({
      expedienteId,
      constructorItemId,
      constructorNombre: constructorNombre.trim(),
      constructorNit,
      fechaSolicitud,
      fechaOferta,
      valorOfertado,
      plazoOfertado,
      observaciones,
      docUrl,
      docNombre,
      docPublicId,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })

    // v1.40.0: sello «Última edición» — quien presenta solicitudes de oferta.
    await expedienteRepository.registrarUltimaEdicion(expedienteId, sesion.usuarioId)

    return NextResponse.json({ oferta }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear oferta'
    console.error('[API] Error al crear oferta:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
