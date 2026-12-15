// ===================================================================
// API ROUTE: /api/almacen/inventario
// ===================================================================
// Lista y gestiona items del inventario del almacén.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { inventarioRepository } from '@gestion/data/repositories/almacen'
import { obtenerSesionActual, tienePermiso } from '@gestion/infraestructura/auth/session'
import { validarPertenenciaEjercicio, requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q')

    if (query) {
      const items = await inventarioRepository.buscar(sesion.ejercicioId, query)
      return NextResponse.json({ items })
    }

    const items = await inventarioRepository.listar(sesion.ejercicioId)
    return NextResponse.json({ items })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const itemId = searchParams.get('id')

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    if (itemId) {
      // SEC-02: el ítem debe pertenecer al ejercicio contable activo.
      const pertenencia = await validarPertenenciaEjercicio('inventarioItem', itemId, sesion)
      if (!pertenencia.ok) return pertenencia.response
      await inventarioRepository.eliminar(itemId)
    } else {
      // Borrado masivo: acción destructiva reservada a DUEÑO y ADMINISTRADOR.
      if (!tienePermiso(sesion, ['DUEÑO', 'ADMINISTRADOR'])) {
        return NextResponse.json(
          { error: 'Solo el Dueño o un Administrador pueden eliminar todo el inventario' },
          { status: 403 },
        )
      }
      await inventarioRepository.eliminarTodos(sesion.ejercicioId)
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
