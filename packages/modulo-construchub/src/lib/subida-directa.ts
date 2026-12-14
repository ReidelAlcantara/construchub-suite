// ===================================================================
// LIB: Subida directa a Cloudinary desde el cliente (v1.43.2)
// ===================================================================
// PROBLEMA: los anexos de los expedientes subían como multipart al
// servidor (fetch+FormData → ruta API → Cloudinary). Vercel limita el
// CUERPO de las funciones a ~4.5 MB (FUNCTION_PAYLOAD_TOO_LARGE), así
// que los PDF escaneados (actas de inicio, típicamente de 5-15 MB)
// NUNCA llegaban a la ruta — fallaban con un error críptico aunque la
// app declara 10 MB de máximo.
//
// SOLUCIÓN (patrón de «subida firmada», ya previsto en cloudinary.ts):
//   1. El cliente pide una FIRMA a POST /api/uploads/sign (JSON mínimo)
//   2. El cliente sube el archivo DIRECTO a Cloudinary por XHR
//      (progreso real, sin pasar por Vercel → hasta 10 MB)
//   3. El cliente guarda el documento por JSON con la URL pública
//      (las rutas de expedientes ya aceptan url/docUrl por JSON)
//
// La firma NUNCA expone el api_secret; el servidor solo firma
// (timestamp, folder). Funciona igual en web y escritorio: el XHR a
// api.cloudinary.com no pasa por el puente del escritorio (URL
// externa) y la CSP ya se amplía para permitirlo.
// ===================================================================

'use client'

import { rutaInterna } from '../rutas'

/** Máximo real soportado (Cloudinary plan gratuito, recurso imagen). */
export const TAMANIO_MAX_SUBIDA = 10 * 1024 * 1024 // 10 MB

/** Tipos permitidos — igual que las rutas del expediente. */
export const MIME_PERMITIDOS_SUBIDA = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const

interface FirmaUpload {
  cloudName: string
  apiKey: string
  timestamp: number
  signature: string
  folder: string
}

export interface SubidaDirecta {
  url: string
  publicId: string
  tamaño: number
}

/** Mensajes claros ANTES de intentar subir. */
export function validarArchivoParaSubida(archivo: File): string | null {
  if (!MIME_PERMITIDOS_SUBIDA.includes(archivo.type as (typeof MIME_PERMITIDOS_SUBIDA)[number])) {
    return `Tipo no permitido: ${archivo.type || 'desconocido'}. Use PDF, JPEG, PNG, WebP o GIF.`
  }
  if (archivo.size > TAMANIO_MAX_SUBIDA) {
    return `El archivo pesa ${(archivo.size / 1048576).toFixed(1)} MB y el máximo es ${
      TAMANIO_MAX_SUBIDA / 1048576
    } MB. Redúzcalo (p. ej. reexporte el PDF escaneado con compresión) e inténtelo de nuevo.`
  }
  if (archivo.size === 0) {
    return 'El archivo está vacío.'
  }
  return null
}

/**
 * Sube un archivo DIRECTO a Cloudinary con firma del servidor.
 * Devuelve la URL pública segura y el public_id (para poder borrarlo
 * del almacenamiento si el documento se elimina).
 *
 * onProgreso (0-100) usa el progreso REAL de la subida del XHR.
 */
export function subirArchivoDirectoCloudinary(
  archivo: File,
  carpeta: string,
  onProgreso?: (porcentaje: number) => void,
): Promise<SubidaDirecta> {
  return (async () => {
    const errorValidacion = validarArchivoParaSubida(archivo)
    if (errorValidacion) throw new Error(errorValidacion)

    // 1) Firma del servidor (JSON mínimo — sin límite de Vercel).
    const res = await fetch(rutaInterna('/api/uploads/sign'), {
      cache: 'no-store',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ carpeta }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data.error ?? 'No se pudo autorizar la subida del archivo')
    }
    const firma = (await res.json()) as FirmaUpload

    // 2) XHR directo a Cloudinary (progreso real; NO pasa por Vercel
    //    ni por el puente del escritorio — URL externa absoluta).
    return new Promise<SubidaDirecta>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      const formData = new FormData()
      formData.append('file', archivo)
      formData.append('api_key', firma.apiKey)
      formData.append('timestamp', String(firma.timestamp))
      formData.append('folder', firma.folder)
      formData.append('signature', firma.signature)

      // v1.38.0: los PDF suben como recurso «image» (admite
      // transformaciones → miniatura de la 1.ª página).
      xhr.open('POST', `https://api.cloudinary.com/v1_1/${firma.cloudName}/image/upload`)

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgreso) {
          onProgreso(Math.round((e.loaded / e.total) * 100))
        }
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const data = JSON.parse(xhr.responseText)
            resolve({
              url: data.secure_url as string,
              publicId: data.public_id as string,
              tamaño: (data.bytes as number) ?? archivo.size,
            })
          } catch {
            reject(new Error('Respuesta inválida de Cloudinary'))
          }
        } else {
          try {
            const data = JSON.parse(xhr.responseText)
            const detalle =
              data?.error?.message ??
              (xhr.status === 401 ? 'Firma de subida inválida o expirada' : undefined)
            reject(new Error(detalle ?? `Cloudinary respondió ${xhr.status}`))
          } catch {
            reject(new Error(`Cloudinary respondió ${xhr.status}`))
          }
        }
      }
      xhr.onerror = () => reject(new Error('Error de red al subir el archivo'))
      xhr.send(formData)
    })
  })()
}
