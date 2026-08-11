// ===================================================================
// API ROUTE: /api/auth/login
// ===================================================================
// Autentica a un usuario con su PIN. Recibe { usuarioId, pin } y
// devuelve los datos de la sesión, estableciendo una cookie HTTP-only
// con el JWT.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { autenticarUsuarioUseCase, listarEjerciciosUseCase } from '@/infrastructure/container'
import { establecerSesion } from '@/infrastructure/auth/session'
import { db } from '@/lib/db'
import type { SesionUsuario } from '@/domain/types'

/**
 * Asegura que existan ejercicios contables desde 2024 hasta el año actual + 1.
 * Se ejecuta en cada login para garantizar que siempre haya ejercicios
 * disponibles sin necesidad de crearlos manualmente.
 */
async function asegurarEjercicios() {
  const anioActual = new Date().getFullYear()
  const anioFuturo = anioActual + 1

  for (let anio = 2024; anio <= anioFuturo; anio++) {
    const existe = await db.ejercicioContable.findUnique({ where: { anio } })
    if (!existe) {
      await db.ejercicioContable.create({
        data: {
          anio,
          nombre: `Ejercicio ${anio}`,
          activo: anio === anioActual,
        },
      })
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    // Asegurar ejercicios contables antes del login.
    await asegurarEjercicios()

    const body = await request.json()
    const { usuarioId, pin } = body as { usuarioId?: string; pin?: string }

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

    // Ejecutar el caso de uso de autenticación.
    const usuario = await autenticarUsuarioUseCase.ejecutar(usuarioId, pin)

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
    const mensaje = error instanceof Error ? error.message : 'Error al iniciar sesión'
    console.error('[API] Error en login:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 401 })
  }
}
