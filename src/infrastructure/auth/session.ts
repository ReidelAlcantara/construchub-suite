// ===================================================================
// CAPA DE INFRAESTRUCTURA - Utilidades de sesión (server-side)
// ===================================================================
// Funciones para gestionar la sesión del usuario en el servidor
// (cookies HTTP-only con el JWT).
// ===================================================================

import { cookies } from 'next/headers'
import { verificarToken } from './index'
import type { SesionUsuario, RolUsuario } from '@/domain/types'

/** Nombre de la cookie que almacena el JWT. */
export const SESSION_COOKIE = 'construchub_session'

/** Duración del JWT en segundos (7 días). */
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60

/**
 * Crea o actualiza la cookie de sesión con un JWT.
 * Debe llamarse dentro de un Server Action o Route Handler.
 */
export async function establecerSesion(sesion: SesionUsuario): Promise<void> {
  const cookieStore = await cookies()
  // Generamos el token en el módulo de auth y lo guardamos en cookie HTTP-only.
  const { generarToken } = await import('./index')
  const token = generarToken(sesion)
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: MAX_AGE_SECONDS,
    path: '/',
  })
}

/**
 * Elimina la cookie de sesión (logout).
 */
export async function cerrarSesion(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE)
}

/**
 * Obtiene la sesión actual a partir de la cookie.
 * Devuelve null si no hay sesión o el token es inválido.
 */
export async function obtenerSesionActual(): Promise<SesionUsuario | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (!token) return null

  try {
    const payload = verificarToken<{
      usuarioId: string
      nombre: string
      rol: RolUsuario
      ejercicioId: string | null
      ejercicioAnio: number | null
    }>(token)
    return {
      usuarioId: payload.usuarioId,
      nombre: payload.nombre,
      rol: payload.rol,
      ejercicioId: payload.ejercicioId,
      ejercicioAnio: payload.ejercicioAnio,
    }
  } catch {
    return null
  }
}

/**
 * Obtiene la sesión actual o lanza un error si no está autenticado.
 * Útil para proteger API routes.
 */
export async function requerirSesion(): Promise<SesionUsuario> {
  const sesion = await obtenerSesionActual()
  if (!sesion) {
    throw new Error('No autenticado')
  }
  return sesion
}

/**
 * Verifica si el usuario actual tiene uno de los roles permitidos.
 */
export function tienePermiso(sesion: SesionUsuario, rolesPermitidos: RolUsuario[]): boolean {
  return rolesPermitidos.includes(sesion.rol)
}
