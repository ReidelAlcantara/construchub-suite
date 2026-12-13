// ===================================================================
// AUTORIZACIÓN DE LA API DE SYNC DEL MÓDULO (F-D.4) — PILA DUAL
// ===================================================================
// El plan fija el destino: «los endpoints LWW de Control de Obra pasan
// de la autorización de servicio de F-0.1 a la SESIÓN de plataforma».
// La regla de producción siempre viva exige que la transición no apague
// nada, así que el shell acepta AMBAS (el mismo patrón de la pila dual
// de F-D.1):
//   1. Secreto de servicio (x-sync-secret vs SYNC_SERVICE_SECRET,
//      timing-safe) — el contrato de F-0.1; el shell sin esa variable
//      lo ignora y vive de la sesión.
//   2. SESIÓN de plataforma (Better Auth, cookie plataforma.*): la
//      cookie viaja sola — el motor del módulo es same-origin y el
//      fetch del navegador la adjunta sin código nuevo en el cliente.
// Fail-closed heredado: sin BETTER_AUTH_SECRET TODO responde 503 (lo
// resuelven las rutas); sin sesión ni secreto, 401.
// ===================================================================
import { timingSafeEqual } from 'crypto'
import { sesionActual } from '@/infraestructura/auth'

/** Cabecera del secreto de servicio (la misma que hornea el cliente). */
export const CABECERA_SECRETO = 'x-sync-secret'

/** ¿La petición lleva el secreto de servicio correcto? Fail-closed. */
export function autorizadoServicio(cabeceras: Headers): boolean {
  const secreto = process.env.SYNC_SERVICE_SECRET
  if (!secreto) return false

  const recibido = cabeceras.get(CABECERA_SECRETO) ?? ''
  if (!recibido || recibido.length !== secreto.length) return false
  try {
    return timingSafeEqual(Buffer.from(recibido), Buffer.from(secreto))
  } catch {
    return false
  }
}

/** ¿La petición está autorizada? (secreto de servicio O sesión viva). */
export async function autorizadoSync(cabeceras: Headers): Promise<boolean> {
  if (autorizadoServicio(cabeceras)) return true
  const sesion = await sesionActual()
  return sesion !== null
}
