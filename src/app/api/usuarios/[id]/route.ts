// ===================================================================
// API ROUTE: /api/usuarios/[id]
// ===================================================================
// Operaciones sobre un usuario específico:
// PATCH  -> actualiza nombre, PIN, rol o estado activo
// DELETE -> elimina un usuario (si no tiene datos asociados)
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { actualizarUsuarioUseCase } from '@/infrastructure/container'
import { obtenerSesionActual, revocarSesionesUsuario } from '@/infrastructure/auth/session'
import { usuarioRepository } from '@/data/repositories'
import type { RolUsuario } from '@/domain/types'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { nombre, pin, pinActual, rol, activo } = body as {
      nombre?: string
      pin?: string
      pinActual?: string
      rol?: RolUsuario
      activo?: boolean
    }

    const actualizado = await actualizarUsuarioUseCase.ejecutar(
      id,
      { nombre, pin, pinActual, rol, activo },
      sesion,
    )

    // SEC-05: si cambió rol, estado o PIN → revocar TODAS las sesiones
    // del usuario afectado (incluida la del propio editor si se cambia a
    // sí mismo: el 401 del interceptor le llevará al login de nuevo).
    if (pin !== undefined || rol !== undefined || activo !== undefined) {
      await revocarSesionesUsuario(id)
    }

    return NextResponse.json({ usuario: actualizado })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar usuario'
    console.error('[API] Error al actualizar usuario:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || sesion.rol !== 'DUEÑO') {
      return NextResponse.json(
        { error: 'Solo el dueño puede eliminar usuarios' },
        { status: 403 },
      )
    }

    const { id } = await params

    // Verificar que no se intente eliminar al dueño.
    const usuario = await usuarioRepository.obtenerPorId(id)
    if (!usuario) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
    }
    if (usuario.rol === 'DUEÑO') {
      return NextResponse.json(
        { error: 'No se puede eliminar al dueño de la plataforma' },
        { status: 400 },
      )
    }

    await usuarioRepository.eliminar(id)
    // SEC-05: revocar las sesiones del usuario eliminado.
    await revocarSesionesUsuario(id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al eliminar usuario'
    console.error('[API] Error al eliminar usuario:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
