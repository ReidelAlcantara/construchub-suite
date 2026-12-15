// ===================================================================
// CAPA DE INFRAESTRUCTURA - Utilidades de sesión (server-side)
// ===================================================================
// Funciones para gestionar la sesión del usuario en el servidor
// (cookies HTTP-only con el JWT).
//
// SEC-05 — REVOCACIÓN REAL DE SESIONES:
//   - Cada login crea una fila en `Sesion` (id = jti del JWT,
//     token = JWT completo, expiresAt).
//   - obtenerSesionActual verifica en CADA petición que la sesión
//     siga viva en BD, que el usuario esté activo y que el rol sea
//     el vigente (un downgrade DUEÑO→USUARIO surte efecto al instante).
//   - logout elimina la fila → el token queda muerto aunque se copie.
//   - Cambios de rol/activo/PIN revocan todas las sesiones del
//     usuario (véase /api/usuarios/[id]).
//
// Nota de despliegue: los tokens emitidos antes de este cambio no
// llevan jti y se consideran inválidos → el equipo inicia sesión de
// nuevo una única vez tras el deploy.
// ===================================================================

import { cookies, headers } from 'next/headers'
import { verificarToken, decodificarToken } from './index'
import type { SesionUsuario, RolUsuario } from '@suite/modulo-construchub/domain/types'
import { db } from '@gestion/lib/db'
import {
  plataformaConfigurada,
  obtenerPlataforma,
  resolverPuentePlataforma,
  revocarSesionesPlataforma,
  leerCookiePlataforma,
} from './plataforma'

/** Nombre de la cookie que almacena el JWT. */
export const SESSION_COOKIE = 'construchub_session'

/** Duración de la sesión en segundos (7 días). */
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60

/** Sesión enriquecida con el identificador de sesión (jti). */
export type SesionConJti = SesionUsuario & { jti: string }

/**
 * Crea (o renueva) la sesión persistente y fija la cookie con el JWT.
 *
 * - Sin `jtiExistente`: crea una fila nueva en `Sesion` (login).
 * - Con `jtiExistente`: renueva esa fila (cambio de ejercicio) para
 *   no multiplicar sesiones válidas por usuario.
 */
export async function establecerSesion(
  sesion: SesionUsuario,
  opciones?: { jtiExistente?: string },
): Promise<void> {
  const cookieStore = await cookies()
  const { generarToken } = await import('./index')
  const expiresAt = new Date(Date.now() + MAX_AGE_SECONDS * 1000)

  let jti: string
  if (opciones?.jtiExistente) {
    jti = opciones.jtiExistente
    await db.sesion
      .update({
        where: { id: jti },
        data: { ejercicioId: sesion.ejercicioId, expiresAt },
      })
      .catch(() => {
        /* la fila pudo expirar y purgarse: se crea una nueva abajo */
      })
    const existe = await db.sesion.findUnique({ where: { id: jti }, select: { id: true } })
    if (!existe) {
      jti = await crearSesionDb(sesion, expiresAt)
    }
  } else {
    jti = await crearSesionDb(sesion, expiresAt)
  }

  const token = generarToken({ ...sesion, jti })
  await db.sesion
    .update({ where: { id: jti }, data: { token } })
    .catch(() => {
      /* el token ya se persiste en crearSesionDb si es posible */
    })

  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: MAX_AGE_SECONDS,
    path: '/',
  })
}

/** Inserta la fila de sesión y devuelve su id (jti). */
async function crearSesionDb(sesion: SesionUsuario, expiresAt: Date): Promise<string> {
  const fila = await db.sesion.create({
    data: {
      // El token definitivo se escribe justo después de firmarlo;
      // provisionalmente guardamos un placeholder único.
      token: `pendiente-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      usuarioId: sesion.usuarioId,
      ejercicioId: sesion.ejercicioId,
      expiresAt,
    },
    select: { id: true },
  })
  return fila.id
}

/**
 * Elimina la cookie de sesión y revoca la sesión persistente.
 * F-D.1: también cierra la sesión de PLATAFORMA (Better Auth) si
 * existe — el logout es único para ambas pilas.
 */
export async function cerrarSesion(): Promise<void> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value

  if (token) {
    const payload = decodificarToken<{ jti?: string }>(token)
    if (payload?.jti) {
      await db.sesion.delete({ where: { id: payload.jti } }).catch(() => {})
    }
  }
  cookieStore.delete(SESSION_COOKIE)

  // Pila de plataforma (F-D.1): la fila legacy puenteada muere y la
  // sesión de Better Auth se revoca server-side.
  if (plataformaConfigurada() && leerCookiePlataforma(cookieStore)) {
    try {
      const cabeceras = await headers()
      const actual = await obtenerPlataforma().api.getSession({ headers: cabeceras })
      if (actual?.session) {
        await db.sesion.delete({ where: { id: actual.session.id } }).catch(() => {})
        await obtenerPlataforma().api.signOut({ headers: cabeceras }).catch(() => {})
      }
    } catch {
      /* sin sesión de plataforma activa no hay nada que cerrar */
    }
  }

  // Purga oportunista de sesiones caducadas (mantenimiento cero-coste).
  await db.sesion.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {})
}

/**
 * Obtiene la sesión actual a partir de la cookie.
 * Devuelve null si no hay sesión, el token es inválido, la sesión
 * fue revocada/expiró, el usuario está desactivado o su rol cambió
 * (en ese caso se devuelve el rol VIGENTE de la BD).
 *
 * F-D.1 — PILA DUAL: primero el JWT legacy (PIN+JWT, credencial de
 * transición); si no hay, la sesión de plataforma (Better Auth,
 * correo/contraseña) puenteada al legado vía usuarioLegadoId. Ambos
 * caminos imponen SEC-05 (activo, rol vigente, revocación real).
 */
export async function obtenerSesionActual(): Promise<SesionUsuario | null> {
  const sesionJwt = await intentarSesionJwt()
  if (sesionJwt) return sesionJwt
  return intentarSesionPlataforma()
}

/** Rama legacy: el JWT firmado + fila en Sesion (SEC-05 original). */
async function intentarSesionJwt(): Promise<SesionUsuario | null> {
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
      jti?: string
    }>(token)

    // SEC-05: tokens previos al endurecimiento (sin jti) → inválidos.
    if (!payload.jti) return null

    // 1) La sesión persistente sigue viva y no ha expirado.
    const sesionDb = await db.sesion.findUnique({
      where: { id: payload.jti },
      select: { usuarioId: true, ejercicioId: true, expiresAt: true },
    })
    if (!sesionDb) return null
    if (sesionDb.expiresAt < new Date()) return null

    // 2) El usuario sigue activo — y su rol es el VIGENTE (SEC-05).
    const usuario = await db.usuario.findUnique({
      where: { id: payload.usuarioId },
      select: { activo: true, rol: true, nombre: true },
    })
    if (!usuario || !usuario.activo) return null

    return {
      usuarioId: payload.usuarioId,
      nombre: usuario.nombre,
      rol: usuario.rol,
      // El ejercicio se lee de la fila de sesión (fuente renovada al
      // cambiar de ejercicio) con fallback al payload del token.
      ejercicioId: sesionDb.ejercicioId ?? payload.ejercicioId,
      ejercicioAnio: payload.ejercicioAnio,
    }
  } catch {
    return null
  }
}

/**
 * Rama de plataforma (F-D.1): cookie de Better Auth → sesión de
 * plataforma → puente al Usuario legacy (usuarioLegadoId) con TODAS
 * las reglas de resolverPuentePlataforma (SEC-05: activo de ambos
 * lados, rol VIGENTE del legado, expiración).
 *
 * El ejercicio contable de la sesión se persiste en la MISMA fila
 * legacy `Sesion` puenteada: su id es el id de la sesión de
 * plataforma (así /api/auth/ejercicio renueva la misma fila vía
 * jtiSesionActual y el cambio de ejercicio funciona igual que en
 * el camino JWT). La fila se crea perezosamente en la primera
 * petición con el ejercicio activo, y muere sola con la revocación.
 */
async function intentarSesionPlataforma(): Promise<SesionUsuario | null> {
  if (!plataformaConfigurada()) return null

  const cookieStore = await cookies()
  if (!leerCookiePlataforma(cookieStore)) return null

  try {
    const cabeceras = await headers()
    const actual = await obtenerPlataforma().api.getSession({ headers: cabeceras })
    if (!actual?.user || !actual.session) return null

    // El vínculo legacy NO viaja en la sesión devuelta (returned:false
    // — pinHash jamás sale del servidor): el puente lo lee de la BD
    // por el userId de plataforma. Siempre actual, siempre del servidor.
    const [usuarioPlataforma, legado, filaEjercicio, ejercicioActivo] = await Promise.all([
      db.user.findUnique({
        where: { id: actual.session.userId },
        select: { activo: true, usuarioLegadoId: true },
      }),
      (async () => {
        const plataforma = await db.user.findUnique({
          where: { id: actual.session.userId },
          select: { usuarioLegadoId: true },
        })
        if (!plataforma?.usuarioLegadoId) return null
        return db.usuario.findUnique({
          where: { id: plataforma.usuarioLegadoId },
          select: { activo: true, rol: true, nombre: true },
        })
      })(),
      db.sesion.findUnique({
        where: { id: actual.session.id },
        select: { ejercicioId: true, expiresAt: true },
      }),
      db.ejercicioContable.findFirst({
        where: { activo: true },
        orderBy: { anio: 'desc' },
        select: { id: true, anio: true },
      }),
    ])

    // Resolución ÚNICA del puente con TODOS los actores reales (SEC-05:
    // activo de ambos lados, rol VIGENTE del legado, expiración).
    const resuelto = resolverPuentePlataforma(
      {
        user: {
          activo: usuarioPlataforma?.activo ?? false,
          usuarioLegadoId: usuarioPlataforma?.usuarioLegadoId ?? null,
        },
        // La expiración que manda es la de la SESIÓN DE PLATAFORMA
        // (Better Auth la refresa a diario); la fila legacy solo
        // persiste el ejercicio, no la vigencia.
        session: { id: actual.session.id, expiresAt: new Date(actual.session.expiresAt) },
      },
      legado,
      filaEjercicio,
      ejercicioActivo,
    )
    if (!resuelto) return null

    // Fila legacy perezosa (id = sesión de plataforma): persiste el
    // ejercicio a través de las peticiones y muere con la revocación.
    if (!filaEjercicio) {
      await db.sesion
        .create({
          data: {
            id: resuelto.jti,
            token: `plataforma-${actual.session.id}`,
            usuarioId: resuelto.usuarioId,
            ejercicioId: resuelto.ejercicioId,
            expiresAt: new Date(actual.session.expiresAt),
          },
        })
        .catch(() => {
          /* creada concurrentemente: la fila ya existe, no es error */
        })
    }

    return {
      usuarioId: resuelto.usuarioId,
      nombre: resuelto.nombre,
      rol: resuelto.rol as RolUsuario,
      ejercicioId: resuelto.ejercicioId,
      ejercicioAnio: resuelto.ejercicioAnio,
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

/**
 * Obtiene el jti de la sesión desde la cookie (para renovarla al
 * cambiar de ejercicio sin crear una segunda sesión válida).
 * F-D.1: en la rama de plataforma el jti puenteado es el id de la
 * sesión de plataforma (la fila legacy se crea perezosa en
 * obtenerSesionActual, que SIEMPRE corre antes en los handlers).
 */
export async function jtiSesionActual(): Promise<string | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (token) {
    const payload = decodificarToken<{ jti?: string }>(token)
    if (payload?.jti) return payload.jti
  }

  // Sin JWT: si hay sesión de plataforma, el puente ya estableció la
  // fila legacy con id = sesión de plataforma. Se pide la sesión a
  // Better Auth (sin cookies legacy la fila aún no existiría, pero
  // obtenerSesionActual corre antes en todos los flujos reales).
  if (!plataformaConfigurada()) return null
  if (!leerCookiePlataforma(cookieStore)) return null
  try {
    const cabeceras = await headers()
    const actual = await obtenerPlataforma().api.getSession({ headers: cabeceras })
    return actual?.session?.id ?? null
  } catch {
    return null
  }
}

/**
 * Revoca TODAS las sesiones de un usuario (cambio de rol, baja o
 * reseteo de PIN). Llamado desde /api/usuarios/[id].
 * F-D.1: también revoca las sesiones de PLATAFORMA del legado — el
 * mismo SEC-05 en la pila nueva (la cookie muere en la siguiente
 * petición porque la fila plataforma_session desapareció).
 */
export async function revocarSesionesUsuario(usuarioId: string): Promise<void> {
  await db.sesion.deleteMany({ where: { usuarioId } }).catch(() => {})
  await revocarSesionesPlataforma(usuarioId).catch(() => {})
}
