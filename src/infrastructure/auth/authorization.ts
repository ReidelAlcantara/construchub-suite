// ===================================================================
// HELPERS DE AUTORIZACIÓN PARA API ROUTES
// ===================================================================
// Centraliza las validaciones que antes se repetían inline en cada
// route handler:
//   - Sesión activa
//   - Rol requerido (DUEÑO / ADMINISTRADOR / USUARIO)
//   - Pertenencia al ejercicio activo
//
// Devuelven:
//   - success: true + sesion → continuar
//   - success: false + response → responder con la response de error
//
// Uso típico:
//   export async function POST(request: NextRequest) {
//     const auth = await requiereSesion(request)
//     if (!auth.success) return auth.response
//     const sesion = auth.sesion
//     ...
//   }
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import type { RolUsuario, SesionUsuario } from '@/domain/types'
import { db } from '@/lib/db'

// --- Tipo de retorno del helper ---

type AuthResult =
  | { success: true; sesion: SesionUsuario }
  | { success: false; response: NextResponse }

// --- Helpers base ---

/** Requiere que haya una sesión activa. Si no, devuelve 401. */
export async function requiereSesion(): Promise<AuthResult> {
  const sesion = await obtenerSesionActual()
  if (!sesion) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Debe iniciar sesión' },
        { status: 401 },
      ),
    }
  }
  return { success: true, sesion }
}

/** Requiere sesión Y ejercicio activo. Si no hay ejercicio, 400. */
export async function requiereSesionYEjercicio(): Promise<
  | { success: true; sesion: SesionUsuario }
  | { success: false; response: NextResponse }
> {
  const auth = await requiereSesion()
  if (!auth.success) return auth
  if (!auth.sesion.ejercicioId) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Sin ejercicio contable activo' },
        { status: 400 },
      ),
    }
  }
  return { success: true, sesion: auth.sesion }
}

/** Requiere sesión Y que el usuario tenga uno de los roles indicados. */
export async function requiereRol(
  ...rolesPermitidos: RolUsuario[]
): Promise<AuthResult> {
  const auth = await requiereSesion()
  if (!auth.success) return auth
  if (!rolesPermitidos.includes(auth.sesion.rol)) {
    return {
      success: false,
      response: NextResponse.json(
        {
          error: `Acceso denegado. Roles permitidos: ${rolesPermitidos.join(', ')}`,
        },
        { status: 403 },
      ),
    }
  }
  return { success: true, sesion: auth.sesion }
}

/** Requiere sesión, ejercicio activo Y rol. Combina los tres. */
export async function requiereRolYEjercicio(
  ...rolesPermitidos: RolUsuario[]
): Promise<
  | { success: true; sesion: SesionUsuario }
  | { success: false; response: NextResponse }
> {
  const auth = await requiereRol(...rolesPermitidos)
  if (!auth.success) return auth
  if (!auth.sesion.ejercicioId) {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Sin ejercicio contable activo' },
        { status: 400 },
      ),
    }
  }
  return { success: true, sesion: auth.sesion }
}

// --- Validación de pertenencia al ejercicio ---

/**
 * Verifica que un recurso identificado por su ID pertenece al
 * ejercicio contable activo de la sesión.
 *
 * Soporta los modelos más comunes. Si el recurso no existe o no
 * pertenece al ejercicio, devuelve 404 / 403.
 *
 * Uso:
 *   const check = await validarPertenenciaEjercicio('objetoObra', id, sesion)
 *   if (!check.ok) return check.response
 */
export async function validarPertenenciaEjercicio(
  modelo:
    | 'objetoObra'
    | 'cartaLimite'
    | 'areaEjecucion'
    | 'certificacionObra'
    | 'presupuestoObra'
    | 'fotoObra'
    | 'expedienteObra'
    | 'valeSalida'
    | 'ofertaComercial'
    | 'facturaComercial'
    | 'facturaServicio'
    | 'modeloPrecons3',
  id: string,
  sesion: SesionUsuario,
): Promise<
  | { ok: true; registro: { ejercicioId: string } }
  | { ok: false; response: NextResponse }
> {
  if (!sesion.ejercicioId) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Sin ejercicio contable activo' },
        { status: 400 },
      ),
    }
  }

  // @ts-expect-error — acceso dinámico a un modelo de Prisma
  const registro = await db[modelo].findUnique({
    where: { id },
    select: { ejercicioId: true },
  })

  if (!registro) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Recurso no encontrado' },
        { status: 404 },
      ),
    }
  }

  if (registro.ejercicioId !== sesion.ejercicioId) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            'El recurso no pertenece al ejercicio contable activo. ' +
            'Operación denegada para evitar modificar datos de otros años.',
        },
        { status: 403 },
      ),
    }
  }

  return { ok: true, registro }
}
