// ===================================================================
// API ROUTE: /api/uploads/sign
// ===================================================================
// Firma una subida DIRECTA del cliente a Cloudinary (patrón «signed
// upload»): el archivo grande NUNCA pasa por Vercel (límite ~4.5 MB
// de cuerpo) — el cliente lo sube directo con esta firma y luego
// guarda el documento por JSON con la URL pública resultante.
//
// v1.43.2: creada para los anexos del módulo Expedientes de Obra
// (acta de inicio y demás documentos/actas, contrato de ejecución,
// ofertas, representantes, libro de obra). Reutilizable por cualquier
// módulo que adopte la subida directa.
//
// Firma EXACTAMENTE (timestamp, folder) — Cloudinary valida la firma
// contra los parámetros recibidos (excluyendo file, api_key,
// resource_type y cloud_name), por eso resource_type NO se firma.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { v2 as cloudinary } from 'cloudinary'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

/** Carpetas permitidas (prefijo común del proyecto en Cloudinary). */
const PREFIJO_CARPETAS = 'construchub/'

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    const carpetaSolicitada =
      typeof body?.carpeta === 'string' && body.carpeta.trim()
        ? body.carpeta.trim()
        : 'construchub/expedientes/documentos'

    // Blanca de carpetas: solo dentro del árbol del proyecto.
    if (
      !carpetaSolicitada.startsWith(PREFIJO_CARPETAS) ||
      carpetaSolicitada.includes('..') ||
      !/^[A-Za-z0-9/_-]+$/.test(carpetaSolicitada)
    ) {
      return NextResponse.json(
        { error: 'Carpeta de subida no permitida' },
        { status: 400 },
      )
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME
    const apiKey = process.env.CLOUDINARY_API_KEY
    const apiSecret = process.env.CLOUDINARY_API_SECRET
    if (!cloudName || !apiKey || !apiSecret) {
      return NextResponse.json(
        { error: 'El almacenamiento de archivos no está configurado' },
        { status: 500 },
      )
    }

    const timestamp = Math.round(Date.now() / 1000)
    // Parámetros firmados: EXACTAMENTE los que el cliente enviará en
    // el formulario (sin file/api_key/resource_type/cloud_name).
    const signature = cloudinary.utils.api_sign_request(
      { timestamp: String(timestamp), folder: carpetaSolicitada },
      apiSecret,
    )

    return NextResponse.json({
      cloudName,
      apiKey,
      timestamp,
      signature,
      folder: carpetaSolicitada,
    })
  } catch (error) {
    console.error('[API] Error al firmar subida:', error)
    return NextResponse.json({ error: 'Error al firmar la subida' }, { status: 500 })
  }
}
