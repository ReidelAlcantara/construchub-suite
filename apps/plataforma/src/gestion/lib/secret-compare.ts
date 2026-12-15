// ===================================================================
// UTILIDADES CRIPTOGRÁFICAS (SEC-18)
// ===================================================================

import { timingSafeEqual } from 'crypto'

/**
 * Comparación de secretos en tiempo constante (evita ataques de timing).
 * Compara longitudes primero para no filtrar información por timingSafeEqual.
 */
export function secretosIguales(recibido: string | undefined | null, esperado: string | undefined | null): boolean {
  if (!recibido || !esperado) return false
  const a = Buffer.from(recibido)
  const b = Buffer.from(esperado)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
