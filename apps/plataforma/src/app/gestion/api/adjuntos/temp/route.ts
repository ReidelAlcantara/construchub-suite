// ===================================================================
// API ROUTE: /api/adjuntos/temp
// ===================================================================
// Sube un archivo a Cloudinary SIN guardar en la BD.
// Se usa cuando el documento padre (factura, certificación) aún no
// existe. El cliente recibe la URL + publicId y los guarda en estado
// local; cuando se guarda el documento padre, se llama a
// POST /api/adjuntos/commit para asociarlos al refId real.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { subirArchivoCloudinary, eliminarArchivoCloudinary } from '@gestion/lib/cloudinary'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { db } from '@gestion/lib/db'

const TAMANIO_MAX = 10 * 1024 * 1024 // 10 MB

const MIME_PERMITIDOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const formData = await request.formData()
    const archivo = formData.get('archivo') as File | null
    const carpetaOverride = formData.get('carpeta') as string | null

    if (!archivo || !(archivo instanceof File)) {
      return NextResponse.json({ error: 'Archivo requerido' }, { status: 400 })
    }
    if (!MIME_PERMITIDOS.includes(archivo.type)) {
      return NextResponse.json(
        { error: `Tipo MIME no permitido: ${archivo.type}` },
        { status: 400 },
      )
    }
    if (archivo.size > TAMANIO_MAX) {
      return NextResponse.json(
        { error: `El archivo excede el tamaño máximo de ${TAMANIO_MAX / 1024 / 1024} MB` },
        { status: 400 },
      )
    }

    const buffer = Buffer.from(await archivo.arrayBuffer())

    // Carpeta: si no se especifica, usar "construchub/temporales"
    const carpeta = carpetaOverride || 'construchub/temporales'

    const resultado = await subirArchivoCloudinary({
      buffer,
      nombre: archivo.name,
      mimeType: archivo.type,
      carpeta,
    })

    return NextResponse.json({
      url: resultado.url,
      publicId: resultado.publicId,
      nombre: archivo.name,
      tamaño: resultado.tamaño,
      mimeType: archivo.type,
      tipo: archivo.type === 'application/pdf' ? 'PDF' : 'IMAGEN',
    }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al subir archivo'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

/**
 * DELETE /api/adjuntos/temp?publicId=...
 * Elimina un archivo temporal de Cloudinary (cuando el usuario cancela
 * el formulario y no quiere commitearlo a la BD).
 */
export async function DELETE(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const publicId = searchParams.get('publicId')

    if (!publicId) {
      return NextResponse.json({ error: 'publicId requerido' }, { status: 400 })
    }

    // SEGURIDAD (SEC-06): SOLO se pueden eliminar assets de la carpeta
    // TEMPORAL. El prefijo 'construchub/' era insuficiente: incluía los
    // definitivos (vales, facturas, certificaciones, expedientes…), y un
    // usuario de rol mínimo podía destruir el escaneo físico de cualquier
    // documento de cualquier ejercicio con solo cambiar el publicId.
    if (!publicId.startsWith('construchub/temporales')) {
      return NextResponse.json(
        {
          error:
            'Solo se pueden eliminar archivos temporales (pendientes de commitear). ' +
            'Los documentos definitivos se gestionan desde su módulo.',
        },
        { status: 403 },
      )
    }

    // Doble verificación: el asset no debe estar referenciado como
    // definitivo en la BD (defensa en profundencia ante carpetas mal
    // asignadas por módulos antiguos).
    const referenciado = await db.adjuntoDocumento.findFirst({
      where: { publicId },
      select: { id: true },
    })
    if (referenciado) {
      return NextResponse.json(
        { error: 'El archivo ya está commiteado como documento definitivo' },
        { status: 409 },
      )
    }

    await eliminarArchivoCloudinary(publicId)
    return NextResponse.json({ ok: true })
  } catch (error) {
    // No es crítico: el archivo puede quedar huérfano
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar'
    console.warn('[adjuntos/temp] DELETE:', mensaje)
    return NextResponse.json({ ok: true, warning: mensaje })
  }
}
