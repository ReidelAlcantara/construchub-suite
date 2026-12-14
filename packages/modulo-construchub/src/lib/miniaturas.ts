// ===================================================================
// MINIATURAS DE ANEXOS DE CLOUDINARY (v1.38.0)
// ===================================================================
// Helper compartido (UI + generador de PDF del expediente) para
// construir URLs de miniatura de los archivos anexos:
//
//   · Imágenes (image/upload): transformación clásica de Cloudinary
//     (ancho limitado, calidad automática, JPEG) — funciona desde
//     siempre.
//   · PDFs subidos como «image» (v1.38.0+): Cloudinary renderiza la
//     PRIMERA PÁGINA del PDF como imagen al pedirle una
//     transformación con formato de imagen (f_jpg). Se añade pg_1
//     para hacerlo explícito.
//   · PDFs antiguos (raw/upload, pre-v1.38.0): los recursos «raw»
//     NO admiten transformaciones → null (icono de documento).
//
// Nota: los PDFs que la app sube desde v1.38.0 van a image/upload
// (ver src/lib/cloudinary.ts) para que la primera página pueda
// previsualizarse como miniatura en la galería del expediente.
// ===================================================================

/** ¿La URL apunta a un recurso Cloudinary de tipo imagen (transformable)? */
function esCloudinaryImagen(url: string): boolean {
  return url.includes('/image/upload/')
}

/** ¿La URL apunta a un PDF (por extensión del nombre o de la URL)? */
export function esUrlPdf(url: string, nombreArchivo?: string | null): boolean {
  const n = (nombreArchivo ?? '').toLowerCase()
  if (n.endsWith('.pdf')) return true
  const u = url.toLowerCase().split('?')[0]
  return u.endsWith('.pdf') || u.includes('/raw/upload/')
}

/**
 * URL de miniatura de un anexo (imagen o primera página de un PDF
 * transformable). Devuelve null cuando NO se puede generar miniatura:
 * PDFs en raw/upload (antiguos) o archivos fuera de Cloudinary.
 */
export function urlMiniaturaAnexo(
  url: string,
  ancho = 480,
  nombreArchivo?: string | null,
): string | null {
  if (!url) return null
  if (!esCloudinaryImagen(url)) return null
  const esPdf = esUrlPdf(url, nombreArchivo)
  // pg_1: primera página (solo tiene efecto en PDFs; en imágenes se ignora)
  const transform = esPdf
    ? `w_${ancho},c_limit,q_auto,f_jpg,pg_1`
    : `w_${ancho},c_limit,q_auto,f_jpg`
  return url.replace('/image/upload/', `/image/upload/${transform}/`)
}
