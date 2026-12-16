// ===================================================================
// LIB: Validación de URLs de anexos (server-side, v1.43.2)
// ===================================================================
// Con la subida directa a Cloudinary, las rutas de expedientes
// registran el documento por JSON con la URL pública que devolvió el
// almacenamiento. Este helper garantiza que la URL recibida por JSON
// (cuando viene) sea https y esté alojada en Cloudinary — evita que
// un cliente registre enlaces arbitrarios como «archivo».
// ===================================================================

/** ¿Es una URL de anexo aceptable? (vacía/null → válida: sin anexo) */
export function urlAnexoValida(url: string | null | undefined): boolean {
  if (!url) return true
  return /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/.+/.test(url)
}

/** Mensaje de error estándar cuando la URL no pasa la validación. */
export const ERROR_URL_ANEXO =
  'La URL del archivo no es válida (se esperaba un anexo de Cloudinary)'
