// ===================================================================
// AUTENTICACIÓN DEL SHELL — la identidad única de la suite (F-D.3)
// ===================================================================
// Reutiliza @suite/auth (F-C.4) + el adaptador Prisma sobre Neon
// (F-D.1). La base es la MISMA de ConstrucHub durante la transición:
// un usuario creado por el administrador de construchub (F-D.1, alta
// con credencialesPlataforma) entra aquí con el mismo correo/contraseña
// — y la cookie de sesión es válida en AMBAS apps cuando comparten
// dominio (F-D.7 fusiona los despliegues).
//
// basePath '/api/auth' (aquí no hay login legacy por PIN que
// protejer); cookie 'plataforma.*' — la misma familia que lee
// construchub. Fail-closed: sin BETTER_AUTH_SECRET (≥32) el árbol
// responde 503 (mismo diseño que F-0.1/F-D.1).
// ===================================================================

import { headers } from 'next/headers'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { twoFactor } from 'better-auth/plugins'
import { crearServidorAuth, type InstanciaServidorAuth } from '@suite/auth'
import { obtenerPrisma } from '@/lib/db'

export const SECRETO_ENV = 'BETTER_AUTH_SECRET'

/** ¿El shell tiene su secreto de plataforma? (fail-closed si no). */
export function plataformaConfigurada(): boolean {
  const secreto = process.env[SECRETO_ENV] ?? ''
  return secreto.length >= 32
}

let instancia: InstanciaServidorAuth | null = null

/** La instancia de Better Auth del shell (singleton perezoso). */
export function obtenerPlataforma(): InstanciaServidorAuth {
  if (instancia) return instancia

  const secreto = process.env[SECRETO_ENV] ?? ''
  instancia = crearServidorAuth({
    datos: prismaAdapter(obtenerPrisma(), { provider: 'postgresql' }),
    secreto,
    urlBase: process.env.BETTER_AUTH_URL || undefined,
    // Sin puente legacy aquí: el shell habla directamente con la
    // identidad de plataforma (rol/activo son columnas del user).
    camposAdicionales: {
      usuarioLegadoId: { type: 'string', required: false, input: false, returned: false },
      pinHash: { type: 'string', required: false, input: false, returned: false },
    },
    plugins: [twoFactor()],
    rutaBase: '/api/auth',
    // F-D.4: el servidor de E2E (Playwright) hace varios sign-in por
    // corrida y colisiona con el 429 del límitador de Better Auth —
    // apagado SOLO bajo esa marca; producción conserva el límite.
    limitador: process.env.E2E_AUTH_RATE_LIMIT_OFF === '1' ? false : undefined,
  })
  return instancia
}

/** Sesión del shell o null (fail-closed sin secreto o sin cookie). */
export async function sesionActual() {
  if (!plataformaConfigurada()) return null
  try {
    // Import ESTÁTICO de next/headers (el dinámico falla en el runtime
    // del App Router — lección de este primer e2e del shell).
    const cabeceras = await headers()
    const actual = await obtenerPlataforma().api.getSession({ headers: cabeceras })
    if (!actual?.user || !actual.session) return null
    const usuario = actual.user as { activo?: boolean; rol?: string }
    if (usuario.activo === false) return null
    return actual
  } catch {
    return null
  }
}
