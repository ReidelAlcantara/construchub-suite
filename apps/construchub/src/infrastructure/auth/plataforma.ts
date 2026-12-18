// ===================================================================
// INFRAESTRUCTURA DE AUTENTICACIÓN — Identidad de plataforma (F-D.1)
// ===================================================================
// Cablea el esqueleto de @suite/auth (F-C.4) a ConstrucHub con el
// adaptador de Prisma sobre Neon: las tablas plataforma_* viven en la
// MISMA base que los 38 modelos (migración 20261212000000) hasta la
// consolidación de F-D.6, cuando pasan al esquema `auth`.
//
// Transición PIN+JWT → correo/contraseña (regla de producción viva):
//   · BETTER_AUTH_SECRET SIN configurar → la plataforma está
//     «apagada» (fail-closed 503 en /api/auth-plataforma/*) y el
//     login por PIN+JWT sigue EXACTAMENTE igual que hoy. El
//     orquestador la enciende seteando el secreto en Vercel y
//     redeployando: cero pasos destructivos.
//   · Configurada → los usuarios migrados entran por
//     correo/contraseña (Better Auth) y el resto por PIN (transición).
//   · El puente a la sesión legacy (usuarioLegadoId) preserva SEC-05
//     completo: activo, rol VIGENTE y revocación real de sesiones.
//   · 2FA opcional: el plugin twoFactor queda cableado (tablas
//     plataforma_two_factor); se activa por usuario cuando la UI de
//     plataforma lo ofrezca.
// ===================================================================

import { prismaAdapter } from 'better-auth/adapters/prisma'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { twoFactor } from 'better-auth/plugins'
import { crearServidorAuth, type InstanciaServidorAuth } from '@suite/auth'
import { db } from '@/lib/db'

export const SECRETO_PLATAFORMA_ENV = 'BETTER_AUTH_SECRET'

/**
 * ¿La plataforma está configurada en este entorno?
 * Regla heredada de JWT_SECRET: secreto OBLIGATORIO de ≥32 caracteres,
 * sin fallback. Un secreto presente pero corto se trata como «no
 * configurado» (fail-closed) y se registra el error: producción
 * legacy nunca se cae por una mala configuración de la plataforma.
 */
export function plataformaConfigurada(): boolean {
  const secreto = process.env[SECRETO_PLATAFORMA_ENV] ?? ''
  if (secreto.length >= 32) return true
  if (secreto.length > 0) {
    // Presente pero inválido: nunca en claro ni con el valor.
    console.error('[AUTH-PLATAFORMA] BETTER_AUTH_SECRET presente pero < 32 caracteres: plataforma deshabilitada (fail-closed).')
  }
  return false
}

let instancia: InstanciaServidorAuth | null = null

/**
 * La instancia de Better Auth de ConstrucHub (singleton perezoso).
 * Lanza si el secreto no está configurado: los llamadores validan
 * antes con plataformaConfigurada().
 *
 * El modelo de datos se mapea AQUÍ (y solo aquí): las tablas
 * plataforma_* del schema de Prisma con sus nombres canónicos de
 * Better Auth. El secreto ≥32 sin fallback lo exige @suite/auth.
 */
export function obtenerPlataforma(): InstanciaServidorAuth {
  if (instancia) return instancia

  const secreto = process.env[SECRETO_PLATAFORMA_ENV] ?? ''
  instancia = crearServidorAuth({
    // Modelos Prisma con los nombres canónicos de Better Auth
    // (user/account/session/verification/twoFactor); las TABLAS físicas
    // son plataforma_* vía @@map — el adaptador 1.7.30 no admite
    // modelMapping y resuelve los delegates por nombre canónico.
    datos: prismaAdapter(db, { provider: 'postgresql' }),
    secreto,
    // Producción (Vercel) se deriva del origen; el localhost de dev
    // también funciona derivado. Se puede fijar con BETTER_AUTH_URL.
    urlBase: process.env.BETTER_AUTH_URL || undefined,
    // Credenciales de transición y puente con el legado de
    // ConstrucHub: SOLO servidor. `input:false` bloquea que entren por
    // la API pública y `returned:false` que SALGAN en las respuestas de
    // Better Auth (el pinHash jamás viaja; el puente lee el vínculo
    // legacy desde la BD, no desde la sesión devuelta).
    camposAdicionales: {
      usuarioLegadoId: { type: 'string', required: false, input: false, returned: false },
      pinHash: { type: 'string', required: false, input: false, returned: false },
    },
    // 2FA opcional de F-D.1: los endpoints viven desde ya; cada
    // usuario lo activa cuando lo desee (twoFactorEnabled).
    plugins: [twoFactor()],
    // F-D.1: el handler vive bajo /api/auth-plataforma (el namespace
    // /api/auth/* es del login legacy por PIN durante la transición).
    rutaBase: '/api/auth-plataforma',
  })
  return instancia
}

/** Nombre de la cookie de sesión de plataforma (prefijo del envoltorio).
 * En producción Better Auth añade el prefijo `__Secure-` (cookie
 * segura): el perímetro y el puente deben reconocer AMBOS nombres. */
export const COOKIE_PLATAFORMA = 'plataforma.session_token'
export const COOKIE_PLATAFORMA_SEGURA = '__Secure-plataforma.session_token'

/** Lee el valor de la cookie de plataforma bajo cualquiera de sus dos
 * nombres (producción `__Secure-…` / desarrollo plano). */
export function leerCookiePlataforma(
  cookies: { get(nombre: string): { value: string } | undefined },
): string | null {
  return (
    cookies.get(COOKIE_PLATAFORMA_SEGURA)?.value ?? cookies.get(COOKIE_PLATAFORMA)?.value ?? null
  )
}

// -------------------------------------------------------------------
// PUENTE PLATAFORMA → SESIÓN LEGACY (pureza testeable)
// -------------------------------------------------------------------

/** Lo mínimo que el puente necesita de la sesión de Better Auth. */
export interface PuentePlataforma {
  user: { activo: boolean; usuarioLegadoId: string | null }
  session: { id: string; expiresAt: Date }
}

/** El legado de ConstrucHub que el puente exige (SEC-05 vigente). */
export interface LegadoPuente {
  activo: boolean
  rol: string
  nombre: string
}

/** Resolución del puente: la sesión de plataforma traducida a la
 * SesionUsuario legacy — o null con la causa (fail-closed).
 *
 * Reglas (todas heredadas de SEC-05):
 *   1. El usuario de plataforma debe estar activo.
 *   2. Debe tener vínculo con un Usuario legacy (usuarioLegadoId).
 *   3. El legado debe existir y estar activo.
 *   4. La sesión no puede estar expirada.
 *   5. El rol que viaja es el VIGENTE del legado (downgrades surten
 *      efecto al instante) y el nombre es el del legado.
 */
export function resolverPuentePlataforma(
  puente: PuentePlataforma,
  legado: LegadoPuente | null,
  filaEjercicio: { ejercicioId: string | null } | null,
  ejercicioActivo: { id: string; anio: number } | null,
): {
  usuarioId: string
  nombre: string
  rol: string
  ejercicioId: string | null
  ejercicioAnio: number | null
  /** jti puenteado: el id de la sesión de plataforma (fila legacy). */
  jti: string
} | null {
  if (!puente.user.activo) return null
  if (!puente.user.usuarioLegadoId) return null
  if (!legado || !legado.activo) return null
  if (puente.session.expiresAt.getTime() <= Date.now()) return null

  const ejercicioId = filaEjercicio?.ejercicioId ?? ejercicioActivo?.id ?? null
  return {
    usuarioId: puente.user.usuarioLegadoId,
    nombre: legado.nombre,
    rol: legado.rol,
    ejercicioId,
    ejercicioAnio: ejercicioActivo && ejercicioId === ejercicioActivo.id ? ejercicioActivo.anio : null,
    jti: puente.session.id,
  }
}

// -------------------------------------------------------------------
// ALTA Y CUSTODIA DE CREDENCIALES DE PLATAFORMA (solo administrativa)
// -------------------------------------------------------------------

export interface CredencialesPlataforma {
  correo: string
  contrasena: string
}

export interface UsuarioLegadoParaAlta {
  id: string
  nombre: string
  rol: string
  pinHash: string
}

/** Valida la forma de las credenciales de plataforma. Devuelve el
 * error humano o null si son aceptables. La contraseña mínima la fija
 * el envoltorio (8); el correo con forma simple, sin LDAP. */
export function validarCredencialesPlataforma(cred: CredencialesPlataforma): string | null {
  if (!cred.correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cred.correo)) {
    return 'El correo no tiene un formato válido'
  }
  if (!cred.contrasena || cred.contrasena.length < 8) {
    return 'La contraseña debe tener al menos 8 caracteres'
  }
  return null
}

/**
 * Da de alta (o re-emite) la identidad de plataforma de un usuario
 * legacy: fila plataforma_user + cuenta credential con la contraseña
 * hasheada por Better Auth (scrypt) + pinHash espejado (el PIN sigue
 * válido como credencial de transición). Alta SOLO administrativa —
 * el registro público está deshabilitado en el envoltorio.
 *
 * Si ya existía una identidad para el legado, se sustituye (sus
 * sesiones de plataforma se revocan al re-emitir la contraseña).
 */
export async function darCredencialesPlataforma(
  legado: UsuarioLegadoParaAlta,
  cred: CredencialesPlataforma,
): Promise<{ id: string }> {
  const previo = await db.user.findUnique({
    where: { usuarioLegadoId: legado.id },
    select: { id: true },
  })
  if (previo) {
    await db.session.deleteMany({ where: { userId: previo.id } }).catch(() => {})
    await db.twoFactor.deleteMany({ where: { userId: previo.id } }).catch(() => {})
    await db.account.deleteMany({ where: { userId: previo.id } }).catch(() => {})
    await db.user.delete({ where: { id: previo.id } }).catch(() => {})
  }

  const id = crypto.randomUUID()
  await db.user.create({
    data: {
      id,
      name: legado.nombre,
      email: cred.correo,
      emailVerified: true,
      rol: legado.rol,
      activo: true,
      usuarioLegadoId: legado.id,
      pinHash: legado.pinHash,
      // Hallazgo n.º 5 del informe de integraciones (sesión 33): el
      // alta estampa el plan de forma EXPLÍCITA — la prueba de 30 días
      // corre desde HOY — en vez de heredarlo del default de la columna.
      // El contrato del registro ya no depende del default: aunque la
      // columna cambie, el alta sigue dejando constancia de la fecha.
      plan: 'PRUEBA_30',
      planPruebaDesde: new Date(),
    },
  })
  await db.account.create({
    data: {
      id: crypto.randomUUID(),
      userId: id,
      accountId: id,
      providerId: 'credential',
      password: await hashPassword(cred.contrasena),
    },
  })
  return { id }
}

/** Revoca TODAS las sesiones de plataforma del legado indicado
 * (SEC-05: cambio de rol/estado/PIN o baja). Las cookies mueren en la
 * siguiente petición: getSession ya no encuentra la fila. */
export async function revocarSesionesPlataforma(usuarioLegadoId: string): Promise<void> {
  const usuario = await db.user.findUnique({
    where: { usuarioLegadoId },
    select: { id: true },
  })
  if (!usuario) return
  await db.session.deleteMany({ where: { userId: usuario.id } }).catch(() => {})
  // La fila legacy puenteada (id = sesión de plataforma) también muere.
  await db.sesion.deleteMany({ where: { usuarioId: usuarioLegadoId } }).catch(() => {})
}

/** Verificación de contraseña fuera de HTTP (tests/consistencia).
 * better-auth/crypto firma verifyPassword({ hash, password }). */
export async function verificarContrasenaPlataforma(hash: string, contrasena: string): Promise<boolean> {
  return verifyPassword({ hash, password: contrasena })
}

/** Hasheado de contraseña de plataforma (scrypt de Better Auth). */
export async function hashearContrasenaPlataforma(contrasena: string): Promise<string> {
  return hashPassword(contrasena)
}
