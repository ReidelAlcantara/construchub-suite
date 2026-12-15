// ===================================================================
// API ROUTE: /api/usuarios
// ===================================================================
// Gestión de usuarios (solo Dueño y Administrador).
// GET    -> lista todos los usuarios (incluye inactivos)
// POST   -> crea un nuevo usuario
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import {
  crearUsuarioUseCase,
  listarUsuariosActivosUseCase,
} from '@gestion/infraestructura/container'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { usuarioRepository } from '@gestion/data/repositories'
import type { RolUsuario } from '@suite/modulo-construchub/domain/types'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || (sesion.rol !== 'DUEÑO' && sesion.rol !== 'ADMINISTRADOR')) {
      return NextResponse.json(
        { error: 'No tiene permisos para esta operación' },
        { status: 403 },
      )
    }

    // Para administradores: devolver lista pública simplificada.
    // (Para mantener simple la v1, devolvemos los activos. En el panel
    // administrativo se podrá ampliar para mostrar inactivos.)
    const usuarios = await listarUsuariosActivosUseCase.ejecutar()
    return NextResponse.json({ usuarios })
  } catch (error) {
    console.error('[API] Error al listar usuarios (admin):', error)
    return NextResponse.json(
      { error: 'Error al listar usuarios' },
      { status: 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json(
        { error: 'Debe iniciar sesión' },
        { status: 401 },
      )
    }

    const body = await request.json()
    const { nombre, pin, rol } = body as {
      nombre?: string
      pin?: string
      rol?: RolUsuario
    }

    // Validaciones básicas de entrada.
    if (!nombre || typeof nombre !== 'string' || nombre.trim().length < 3) {
      return NextResponse.json(
        { error: 'El nombre debe tener al menos 3 caracteres' },
        { status: 400 },
      )
    }
    if (!pin || !/^\d{4,8}$/.test(pin)) {
      return NextResponse.json(
        { error: 'El PIN debe tener entre 4 y 8 dígitos numéricos' },
        { status: 400 },
      )
    }
    if (!rol || !['DUEÑO', 'ADMINISTRADOR', 'USUARIO'].includes(rol)) {
      return NextResponse.json(
        { error: 'Rol inválido' },
        { status: 400 },
      )
    }

    const nuevo = await crearUsuarioUseCase.ejecutar({
      nombre: nombre.trim(),
      pin,
      rol,
      solicitadoPor: sesion,
    })

    return NextResponse.json({ usuario: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear usuario'
    console.error('[API] Error al crear usuario:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

// (Eliminado el `export { usuarioRepository }` anti-patrón App Router:
// los route handlers no deben tener exports secundarios. Si alguien
// necesita el repositorio, debe importarlo directamente desde
// '@gestion/data/repositories'.)
