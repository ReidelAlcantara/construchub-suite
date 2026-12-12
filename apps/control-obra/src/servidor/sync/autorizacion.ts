// ===================================================================
// AUTORIZACIÓN DE SERVICIO (F-0.1) — pura, sin @vercel/node
// ===================================================================
// Compara la cabecera 'x-sync-secret' con SYNC_SERVICE_SECRET usando
// comparación en tiempo constante. Fail-closed: sin la variable en el
// servidor, nada pasa. Se movió de api/sync/push.ts (handlers de Vercel
// que se jubilan con el port a Next) para que los route handlers y la
// prueba de superficie (tests/api-superficie.test.ts) la compartan.
// ===================================================================
import { timingSafeEqual } from 'crypto'

/** Cabecera del secreto de servicio (la misma que hornea el cliente). */
export const CABECERA_SECRETO = 'x-sync-secret'

/** ¿La petición lleva el secreto de servicio correcto? Fail-closed. */
export function autorizado(cabeceras: Headers | Record<string, unknown>): boolean {
  const secreto = process.env.SYNC_SERVICE_SECRET
  if (!secreto) return false

  const crudo =
    cabeceras instanceof Headers ? cabeceras.get(CABECERA_SECRETO) : cabeceras[CABECERA_SECRETO]
  const recibido = Array.isArray(crudo) ? String(crudo[0]) : String(crudo ?? '')
  if (!recibido || recibido.length !== secreto.length) return false
  try {
    return timingSafeEqual(Buffer.from(recibido), Buffer.from(secreto))
  } catch {
    return false
  }
}
