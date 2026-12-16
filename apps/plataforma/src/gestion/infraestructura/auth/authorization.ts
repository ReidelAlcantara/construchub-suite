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
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import type { RolUsuario, SesionUsuario } from '@suite/modulo-construchub/domain/types'
import { db } from '@gestion/lib/db'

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
 * Requiere que el ejercicio contable de la sesión NO esté cerrado
 * (FLU-01). Antes la única comprobación de cerrado era el cambio de
 * ejercicio en auth/ejercicio: un usuario con sesión vigente podía
 * seguir escribiendo en un ejercicio ya cerrado.
 *
 * Devuelve null si se puede escribir, o la respuesta de error lista
 * para retornar desde el route handler.
 *
 * Uso:
 *   const bloqueo = await requerirEjercicioAbierto(sesion)
 *   if (bloqueo) return bloqueo
 */
export async function requerirEjercicioAbierto(
  sesion: SesionUsuario,
): Promise<NextResponse | null> {
  if (!sesion.ejercicioId) {
    return NextResponse.json(
      { error: 'Sin ejercicio contable activo' },
      { status: 400 },
    )
  }
  const ejercicio = await db.ejercicioContable.findUnique({
    where: { id: sesion.ejercicioId },
    select: { cerrado: true },
  })
  if (!ejercicio) {
    return NextResponse.json(
      { error: 'Ejercicio contable no encontrado' },
      { status: 400 },
    )
  }
  if (ejercicio.cerrado) {
    return NextResponse.json(
      {
        error:
          'El ejercicio contable está cerrado: no se permiten creaciones, ' +
          'modificaciones ni borrados sobre sus datos.',
      },
      { status: 403 },
    )
  }
  return null
}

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
    | 'obra'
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
    | 'modeloPrecons3'
    | 'inventarioItem'
    | 'configuracionItem'
    | 'informeEjecucionInversion',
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

  // =============================================================
  // CASO ESPECIAL: ExpedienteObra NO tiene columna `ejercicioId`
  // propia (se vincula 1:1 con ObjetoObra, que sí la tiene).
  //
  // El pase SEC-02 (8d6f192) seleccionaba `ejercicioId` directo
  // sobre este modelo y el engine de Prisma lo rechaza en runtime
  // («Unknown field `ejercicioId`») → TODAS las mutaciones del
  // módulo de expedientes (documentos/actas, contrato, ofertas,
  // representantes, libro de obra y borrados) fallaban con el
  // error genérico «Error al agregar documento» y similares,
  // tanto en web como en desktop. Se resuelve el ejercicio a
  // través del objeto de obra asociado.
  // =============================================================
  if (modelo === 'expedienteObra') {
    const expediente = await db.expedienteObra.findUnique({
      where: { id },
      select: { objetoObra: { select: { ejercicioId: true } } },
    })

    if (!expediente) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Recurso no encontrado' },
          { status: 404 },
        ),
      }
    }

    const ejercicioDelExpediente = expediente.objetoObra?.ejercicioId ?? null
    if (ejercicioDelExpediente !== sesion.ejercicioId) {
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

    return { ok: true, registro: { ejercicioId: ejercicioDelExpediente } }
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

  // OBRA (v1.42.0): las obras son GLOBALES — se registran una vez y
  // son visibles/editables desde cualquier ejercicio activo. Para
  // ellas la validación es solo existencia; el ejercicio de origen
  // (si lo hay) es una referencia histórica, no un aislamiento.
  if (modelo === 'obra') {
    return { ok: true, registro: { ejercicioId: registro.ejercicioId ?? '' } }
  }

  // CONFIGURACION: los ítems GLOBALES (ejercicioId null) son válidos
  // para cualquier sesión (así funciona el resto del sistema).
  if (registro.ejercicioId !== null && registro.ejercicioId !== sesion.ejercicioId) {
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

// --- Validación de recursos HIJOS (sin ejercicioId propio) ---

/**
 * Valida que un recurso hijo (material de vale, ítem de carta,
 * cantidad de área) pertenezca al ejercicio activo resolviendo su
 * padre (SEC-02 — las rutas hijas heredaban el hueco de la padre).
 *
 * Uso:
 *   const check = await validarPertenenciaHijo('materialVale', materialId, 'valeId', 'valeSalida', sesion)
 */
export async function validarPertenenciaHijo(
  modeloHijo:
    | 'materialVale'
    | 'cartaLimiteItem'
    | 'areaCantidad',
  id: string,
  campoPadre: string,
  modeloPadre: 'valeSalida' | 'cartaLimite' | 'areaEjecucion',
  sesion: SesionUsuario,
): Promise<{ ok: boolean; response?: NextResponse }> {
  if (!sesion.ejercicioId) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Sin ejercicio contable activo' },
        { status: 400 },
      ),
    }
  }

  // 1) Resolver el padre del hijo.
  // @ts-expect-error — acceso dinámico a un modelo de Prisma
  const hijo = await db[modeloHijo].findUnique({
    where: { id },
    select: { [campoPadre]: true },
  })
  if (!hijo) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Recurso no encontrado' },
        { status: 404 },
      ),
    }
  }
  const padreId = (hijo as Record<string, string>)[campoPadre]

  // 2) Validar el ejercicio del padre.
  const check = await validarPertenenciaEjercicio(modeloPadre, padreId, sesion)
  if (!check.ok) return { ok: false, response: check.response }
  return { ok: true }
}

/**
 * Valida que un ADJUNTO (tabla polimórfica: refTipo/refId) referencie
 * un documento del ejercicio activo (SEC-02).
 */
export async function validarPertenenciaAdjunto(
  id: string,
  sesion: SesionUsuario,
): Promise<{ ok: boolean; response?: NextResponse }> {
  if (!sesion.ejercicioId) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Sin ejercicio contable activo' },
        { status: 400 },
      ),
    }
  }

  const adjunto = await db.adjuntoDocumento.findUnique({
    where: { id },
    select: { refTipo: true, refId: true },
  })
  if (!adjunto) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Adjunto no encontrado' }, { status: 404 }),
    }
  }

  // Mapa refTipo → modelo con ejercicioId.
  const modelos: Partial<Record<string, string>> = {
    VALE_SALIDA: 'valeSalida',
    OFERTA_COMERCIAL: 'ofertaComercial',
    FACTURA_COMERCIAL: 'facturaComercial',
    FACTURA_SERVICIO: 'facturaServicio',
    CERTIFICACION: 'certificacionObra',
    PRESUPUESTO: 'presupuestoObra',
  }
  const modelo = modelos[adjunto.refTipo]
  if (!modelo) {
    // Tipo sin ejercicio asociado (p. ej. expediente): permitir.
    return { ok: true }
  }
  const check = await validarPertenenciaEjercicio(
    modelo as Parameters<typeof validarPertenenciaEjercicio>[0],
    adjunto.refId,
    sesion,
  )
  if (!check.ok) return { ok: false, response: check.response }
  return { ok: true }
}
