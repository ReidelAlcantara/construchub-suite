// ===================================================================
// CAPA DE INFRAESTRUCTURA - Autenticación
// ===================================================================
// Implementación concreta de hashing de PIN y JWT.
// Esta capa puede referenciar librerías externas (bcrypt, jsonwebtoken).
// ===================================================================

import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

// ===================================================================
// JWT_SECRET obligatorio: NO hay fallback por seguridad.
// Si no está definido, la app falla al arrancar en lugar de usar un
// secreto hardcoded que cualquier atacante con el código podría usar
// para firmar tokens válidos.
// ===================================================================
const JWT_SECRET_RAW = process.env.JWT_SECRET
if (!JWT_SECRET_RAW || JWT_SECRET_RAW.length < 32) {
  throw new Error(
    'JWT_SECRET no definido o demasiado corto (mínimo 32 caracteres). ' +
    'Configúralo en las variables de entorno: openssl rand -base64 32'
  )
}
const JWT_SECRET = JWT_SECRET_RAW
const JWT_EXPIRES_IN = '7d' // La sesión dura 7 días

/**
 * Hashea un PIN usando bcrypt con un salt de 10 rondas.
 * El PIN nunca se almacena en claro en la base de datos.
 */
export async function hashearPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, 10)
}

/**
 * Verifica si un PIN coincide con un hash almacenado.
 * Usa comparación constante en tiempo para evitar ataques de timing.
 */
export async function verificarPin(pin: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pin, hash)
}

/**
 * Genera un token JWT con los datos del usuario y el ejercicio seleccionado.
 */
export function generarToken(sesion: {
  usuarioId: string
  nombre: string
  rol: string
  ejercicioId: string | null
  ejercicioAnio: number | null
  /** Identificador de la sesión persistente (SEC-05, revocable). */
  jti?: string
}): string {
  return jwt.sign(sesion, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })
}

/**
 * Verifica y decodifica un token JWT. Lanza error si es inválido o expiró.
 */
export function verificarToken<T = unknown>(token: string): T {
  return jwt.verify(token, JWT_SECRET) as T
}

/**
 * Decodifica un token SIN verificar la firma.
 * Útil para mostrar información del usuario antes de validar la sesión.
 */
export function decodificarToken<T = unknown>(token: string): T | null {
  try {
    return jwt.decode(token) as T
  } catch {
    return null
  }
}
