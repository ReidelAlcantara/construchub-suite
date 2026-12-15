// ===================================================================
// LIB: Configuración de Cloudinary (server-side)
// ===================================================================
// Cloudinary ofrece 25 GB gratis + 25 GB de egress mensual.
// Usamos upload firmado (signed upload) para mayor seguridad:
// el cliente pide una firma al backend y sube el archivo directo
// a Cloudinary, sin exponer la API secret.
// ===================================================================

import { v2 as cloudinary } from 'cloudinary'

let configured = false

function ensureConfigured() {
  if (configured) return
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      'Cloudinary no configurado. Faltan variables de entorno: ' +
        'CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET. ' +
        'Obténlas en https://cloudinary.com/console',
    )
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  })
  configured = true
}

/**
 * Genera parámetros firmados para que el cliente suba un archivo
 * directamente a Cloudinary (upload preset signed mode).
 *
 * El flujo es:
 *   1. Cliente pide firma a POST /api/adjuntos/sign
 *   2. Cliente sube el archivo a Cloudinary con la firma
 *   3. Cliente llama a POST /api/adjuntos con la URL pública devuelta
 *
 * Si no hay upload_preset configurado, se usa signed upload sin preset
 * (requiere API key + secret, lo cual solo es seguro en el servidor).
 */
export async function generarFirmaUpload(params: {
  carpeta: string
  tipoArchivo: 'pdf' | 'imagen'
  nombrePublico?: string
}): Promise<{
  cloudName: string
  apiKey: string
  timestamp: number
  signature: string
  folder: string
  resourceType: 'raw' | 'image'
  publicId?: string
}> {
  ensureConfigured()
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!
  const apiKey = process.env.CLOUDINARY_API_KEY!

  const timestamp = Math.round(Date.now() / 1000)
  const folder = params.carpeta
  // v1.38.0: PDFs también como «image» para poder transformarlos
  // (miniatura de la primera página). Ver subirArchivoCloudinary.
  const resourceType: 'raw' | 'image' = 'image'

  const paramsToSign: Record<string, string> = {
    timestamp: String(timestamp),
    folder,
    resource_type: resourceType,
  }
  if (params.nombrePublico) {
    paramsToSign.public_id = params.nombrePublico
  }

  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    process.env.CLOUDINARY_API_SECRET!,
  )

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    resourceType,
    publicId: params.nombrePublico,
  }
}

/**
 * Sube un archivo directamente a Cloudinary desde el servidor.
 * Útil cuando el archivo ya está en el servidor (FormData recibido vía API).
 *
 * @returns URL segura (https) del recurso en Cloudinary
 */
export async function subirArchivoCloudinary(params: {
  buffer: Buffer
  nombre: string
  mimeType: string
  carpeta: string
}): Promise<{
  url: string
  publicId: string
  tamaño: number
  formato: string
}> {
  ensureConfigured()
  const { buffer, nombre, mimeType, carpeta } = params
  // v1.38.0: los PDF se suben como recurso «image» (no «raw»).
  // Cloudinary trata los PDF como imagen y así admite
  // TRANSFORMACIONES: la galería del expediente puede pedir la
  // primera página del PDF como miniatura JPEG
  // (w_480,c_limit,q_auto,f_jpg,pg_1). La URL original sirve igual
  // para descargar/visualizar el PDF completo. Los PDF subidos antes
  // de v1.38.0 quedaron como raw (no transformables): esos muestran
  // el icono de documento en la galería.
  const resourceType: 'raw' | 'image' = 'image'

  const resultado = await new Promise<{
    secure_url: string
    public_id: string
    bytes: number
    format: string
  }>((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          folder: carpeta,
          resource_type: resourceType,
          public_id: nombre.replace(/\.[^.]+$/, '').substring(0, 80),
          overwrite: false,
          unique_filename: true,
        },
        (error, result) => {
          if (error) reject(error)
          else resolve(result as unknown as {
            secure_url: string
            public_id: string
            bytes: number
            format: string
          })
        },
      )
      .end(buffer)
  })

  return {
    url: resultado.secure_url,
    publicId: resultado.public_id,
    tamaño: resultado.bytes,
    formato: resultado.format,
  }
}

/**
 * Elimina un recurso de Cloudinary por su public_id.
 */
export async function eliminarArchivoCloudinary(publicId: string): Promise<void> {
  ensureConfigured()
  await cloudinary.uploader.destroy(publicId, { resource_type: 'auto' })
}

/**
 * Construye una URL de Cloudinary con transformaciones opcionales.
 * Para PDFs, devuelve la URL directa.
 * Para imágenes, se pueden aplicar transformaciones (thumbnail, formato, etc).
 */
export function construirUrl(params: {
  publicId: string
  formato?: string
  transformaciones?: string
}): string {
  ensureConfigured()
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!
  const base = `https://res.cloudinary.com/${cloudName}`
  const transform = params.transformaciones ? `${params.transformaciones}/` : ''
  const ext = params.formato ? `.${params.formato}` : ''
  return `${base}/${transform}${params.publicId}${ext}`
}

/**
 * Genera una URL firmada (signed URL) para un archivo privado de Cloudinary.
 * La URL expira después del tiempo indicado (default: 1 hora).
 *
 * Requiere que el asset esté marcado como "private" en Cloudinary
 * (mode: 'authenticated' en upload preset).
 *
 * Si el asset es público, esta función NO es necesaria — la URL
 * pública normal funciona. Las signed URLs son para restringir acceso
 * a documentos sensibles (escaneos de facturas, PDFs internos, etc.)
 *
 * @param publicId - ID público del asset en Cloudinary (ej: 'construchub/vales/xyz')
 * @param expiraSegundos - Tiempo de expiración en segundos (default 3600 = 1h)
 * @returns URL firmada que caduca
 */
export function generarUrlFirmada(
  publicId: string,
  expiraSegundos: number = 3600,
): string {
  ensureConfigured()
  // cloudinary.utils.private_download_url genera URLs firmadas
  // para assets privados/authenticated.
  return cloudinary.utils.private_download_url(publicId, 'auto', {
    expires_at: Math.floor(Date.now() / 1000) + expiraSegundos,
    type: 'authenticated',
  })
}

/**
 * Verifica si un publicId corresponde a un asset authenticated en Cloudinary.
 * Por ahora simplemente devuelve false (los assets en ConstrucHub son públicos).
 * En el futuro, si se migran a authenticated, se puede usar este helper
 * para decidir si generar URL firmada o pública.
 */
export function esAssetAuthenticado(_publicId: string): boolean {
  // Por ahora todos los assets son públicos. Si se quiere mayor seguridad
  // en el futuro, migrar los uploads a type: 'authenticated' y activar
  // la generación de URLs firmadas en las respuestas de API.
  return false
}
