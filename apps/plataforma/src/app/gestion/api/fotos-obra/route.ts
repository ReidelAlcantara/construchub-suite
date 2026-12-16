// ===================================================================
// API ROUTE: /api/fotos-obra
// ===================================================================
// Gestiona fotos de obras (registro fotográfico de avance).
// GET  -> lista fotos del ejercicio (con filtros opcionales)
// POST -> sube una foto a Cloudinary y guarda metadata
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { subirArchivoCloudinary, eliminarArchivoCloudinary } from '@gestion/lib/cloudinary'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio, requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'

const TAMANIO_MAX = 10 * 1024 * 1024 // 10 MB
const MIME_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const obraId = searchParams.get('obraId')
    const periodo = searchParams.get('periodo')

    const where: Record<string, unknown> = { ejercicioId: sesion.ejercicioId }
    if (obraId) where.obraId = obraId
    if (periodo) where.periodo = periodo

    const fotos = await db.fotoObra.findMany({
      where,
      orderBy: { fecha: 'desc' },
      include: {
        obra: { select: { id: true, nombre: true } },
        objetoObra: { select: { id: true, nombre: true } },
        usuario: { select: { id: true, nombre: true } },
        // v1.41.0: último editor de la foto (sello de la galería).
        ultimaEdicionUsuario: { select: { nombre: true } },
      },
    })

    const fotosMapeadas = fotos.map((f) => ({
      id: f.id,
      url: f.url,
      nombre: f.nombre,
      descripcion: f.descripcion,
      fecha: f.fecha.toISOString(),
      periodo: f.periodo,
      mimeType: f.mimeType,
      tamaño: f.tamaño,
      obra: f.obra,
      objetoObra: f.objetoObra,
      usuario: f.usuario,
      // v1.41.0: sello «Última edición» + fallback (subidor + momento
      // de subida para fotos legadas sin sello).
      nombreUltimaEdicion: f.ultimaEdicionUsuario?.nombre ?? null,
      ultimaEdicionEn: f.ultimaEdicionEn ? f.ultimaEdicionEn.toISOString() : null,
      createdAt: f.createdAt.toISOString(),
    }))

    return NextResponse.json({ fotos: fotosMapeadas })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    const formData = await request.formData()
    const archivo = formData.get('archivo') as File | null
    const obraId = formData.get('obraId') as string | null
    const objetoObraId = (formData.get('objetoObraId') as string | null) || null
    const descripcion = (formData.get('descripcion') as string | null) || null
    const periodo = (formData.get('periodo') as 'SEMANAL' | 'MENSUAL' | 'DETALLADO') || 'DETALLADO'
    const fechaStr = formData.get('fecha') as string | null

    if (!archivo || !(archivo instanceof File)) {
      return NextResponse.json({ error: 'Archivo requerido' }, { status: 400 })
    }
    if (!obraId) {
      return NextResponse.json({ error: 'Obra requerida' }, { status: 400 })
    }

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    // SEC-02: la obra (y el objeto, si viene) deben pertenecer al
    // ejercicio contable activo.
    const pertObra = await validarPertenenciaEjercicio('obra', obraId, sesion)
    if (!pertObra.ok) return pertObra.response
    if (objetoObraId) {
      const pertObjeto = await validarPertenenciaEjercicio('objetoObra', objetoObraId, sesion)
      if (!pertObjeto.ok) return pertObjeto.response
    }

    if (!MIME_PERMITIDOS.includes(archivo.type)) {
      return NextResponse.json({ error: 'Solo se permiten imágenes (JPG, PNG, WebP, GIF)' }, { status: 400 })
    }
    if (archivo.size > TAMANIO_MAX) {
      return NextResponse.json({ error: 'La imagen excede el tamaño máximo de 10 MB' }, { status: 400 })
    }

    const buffer = Buffer.from(await archivo.arrayBuffer())

    const resultado = await subirArchivoCloudinary({
      buffer,
      nombre: archivo.name,
      mimeType: archivo.type,
      carpeta: 'construchub/fotos-obras',
    })

    const fecha = fechaStr ? new Date(fechaStr) : new Date()

    const nueva = await db.fotoObra.create({
      data: {
        url: resultado.url,
        publicId: resultado.publicId,
        nombre: archivo.name,
        tamaño: resultado.tamaño,
        mimeType: archivo.type,
        descripcion,
        fecha,
        periodo,
        obraId,
        objetoObraId,
        ejercicioId: sesion.ejercicioId,
        usuarioId: sesion.usuarioId,
        // v1.41.0: quien sube la foto es su primera edición.
        ultimaEdicionUsuarioId: sesion.usuarioId,
        ultimaEdicionEn: new Date(),
      },
      include: {
        obra: { select: { id: true, nombre: true } },
        objetoObra: { select: { id: true, nombre: true } },
        usuario: { select: { id: true, nombre: true } },
      },
    })

    return NextResponse.json({
      foto: {
        id: nueva.id,
        url: nueva.url,
        nombre: nueva.nombre,
        descripcion: nueva.descripcion,
        fecha: nueva.fecha.toISOString(),
        periodo: nueva.periodo,
        mimeType: nueva.mimeType,
        tamaño: nueva.tamaño,
        obra: nueva.obra,
        objetoObra: nueva.objetoObra,
        usuario: nueva.usuario,
        // v1.41.0: sello de la foto recién subida.
        nombreUltimaEdicion: nueva.usuario.nombre,
        ultimaEdicionEn: nueva.ultimaEdicionEn
          ? nueva.ultimaEdicionEn.toISOString()
          : null,
      },
    }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al subir foto'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
