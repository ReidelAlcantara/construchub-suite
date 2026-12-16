// ===================================================================
// API ROUTE: /api/auth/login
// ===================================================================
// Autentica a un usuario con su PIN. Recibe { usuarioId, pin } y
// devuelve los datos de la sesión, estableciendo una cookie HTTP-only
// con el JWT.
//
// ENDURECIMIENTO (SEC-01/SEC-16 — auditoría v2):
//   - Rate-limit persistente en BD por usuario y por IP:
//     5 fallos/15 min por usuario → bloqueo escalable; 20 fallos/15
//     min por IP → bloqueo de origen.
//   - Mensajes de error UNIFORMES ("Usuario o PIN incorrecto") para
//     no revelar qué usuarios existen.
//   - La creación de ejercicios (asegurarEjercicios) ahora ocurre
//     SOLO tras autenticar con éxito: un visitante anónimo no puede
//     disparar escrituras en BD.
//   - Registro de cada intento fallido en IntentoLogin (auditoría).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { autenticarUsuarioUseCase, listarEjerciciosUseCase } from '@gestion/infraestructura/container'
import { establecerSesion } from '@gestion/infraestructura/auth/session'
import { db } from '@gestion/lib/db'
import type { SesionUsuario } from '@suite/modulo-construchub/domain/types'

// --- Parámetros del rate-limiting ---
const VENTANA_MS = 15 * 60 * 1000 // ventana de 15 minutos
const MAX_FALLOS_USUARIO = 5 // por usuario en la ventana
const MAX_FALLOS_IP = 20 // por IP en la ventana (todos los usuarios)
const MENSAJE_GENERICO = 'Usuario o PIN incorrectos'

/** IP de origen best-effort (Vercel: cabecera x-forwarded-for). */
function ipOrigen(request: NextRequest): string {
  const xff = request.headers.get('x-forwarded-for')
  if (xff) return xff.split(',')[0].trim()
  return request.headers.get('x-real-ip') ?? 'desconocida'
}

/**
 * Asegura que existan ejercicios contables desde 2024 hasta el año
 * actual + 1. Solo se invoca tras un login EXITOSO (antes corría en
 * cada intento, permitiendo escrituras anónimas en BD).
 */
async function asegurarEjercicios() {
  const anioActual = new Date().getFullYear()
  const anioFuturo = anioActual + 1

  for (let anio = 2024; anio <= anioFuturo; anio++) {
    // upsert tolerante a carreras (dos logins simultáneos de año nuevo)
    await db.ejercicioContable
      .upsert({
        where: { anio },
        update: {},
        create: { anio, nombre: `Ejercicio ${anio}`, activo: anio === anioActual },
      })
      .catch(() => {
        /* P2002: otro login concurrente lo creó — no es un error */
      })
  }
}

/** Registra un intento fallido (rate-limit + auditoría). */
async function registrarFallo(usuarioId: string, ip: string) {
  await db.intentoLogin
    .create({ data: { usuarioId, ip } })
    .catch(() => {
      /* si la tabla aún no existe (pre-migración) no bloqueamos el login */
    })
}

/** Cuenta fallos de un sujeto (usuario o IP) en la ventana. */
async function contarFallos(donde: { usuarioId: string } | { ip: string }): Promise<number> {
  const desde = new Date(Date.now() - VENTANA_MS)
  return db.intentoLogin
    .count({ where: { ...donde, createdAt: { gte: desde } } })
    .catch(() => 0)
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { usuarioId, pin } = body as { usuarioId?: string; pin?: string }
    const ip = ipOrigen(request)

    // Validación de entrada.
    if (!usuarioId || typeof usuarioId !== 'string') {
      return NextResponse.json(
        { error: 'Debe seleccionar un usuario' },
        { status: 400 },
      )
    }
    if (!pin || typeof pin !== 'string' || !/^\d{4,8}$/.test(pin)) {
      return NextResponse.json(
        { error: 'El PIN debe tener entre 4 y 8 dígitos numéricos' },
        { status: 400 },
      )
    }

    // --- Rate-limiting ANTES de tocar bcrypt ---
    const [fallosUsuario, fallosIp] = await Promise.all([
      contarFallos({ usuarioId }),
      contarFallos({ ip }),
    ])
    if (fallosUsuario >= MAX_FALLOS_USUARIO || fallosIp >= MAX_FALLOS_IP) {
      const minutos = Math.ceil(VENTANA_MS / 60_000)
      return NextResponse.json(
        {
          error:
            `Demasiados intentos fallidos. Espere hasta ${minutos} minutos ` +
            'antes de volver a intentarlo.',
        },
        { status: 429, headers: { 'Retry-After': String(VENTANA_MS / 1000) } },
      )
    }

    // Autenticar (errores ya uniformados dentro del caso de uso).
    let usuario
    try {
      usuario = await autenticarUsuarioUseCase.ejecutar(usuarioId, pin)
    } catch {
      await registrarFallo(usuarioId, ip)
      // Mensaje uniforme: no revela si el usuario existe o está activo.
      return NextResponse.json({ error: MENSAJE_GENERICO }, { status: 401 })
    }

    // Login correcto: purgar los fallos del usuario (el contador
    // vuelve a cero para no acumular bloqueos injustos).
    await db.intentoLogin
      .deleteMany({ where: { usuarioId } })
      .catch(() => {})

    // La creación de ejercicios SOLO tras autenticar (SEC-16).
    await asegurarEjercicios()

    // Determinar el ejercicio contable activo para incluirlo en la sesión.
    const ejercicios = await listarEjerciciosUseCase.ejecutar()
    const ejercicioActivo = ejercicios.find((e) => e.activo) ?? null

    const sesion: SesionUsuario = {
      usuarioId: usuario.id,
      nombre: usuario.nombre,
      rol: usuario.rol,
      ejercicioId: ejercicioActivo?.id ?? null,
      ejercicioAnio: ejercicioActivo?.anio ?? null,
    }

    // Establecer la cookie HTTP-only con el JWT.
    await establecerSesion(sesion)

    return NextResponse.json({ sesion })
  } catch (error) {
    console.error('[API] Error inesperado en login:', error)
    return NextResponse.json({ error: 'Error al iniciar sesión' }, { status: 500 })
  }
}
