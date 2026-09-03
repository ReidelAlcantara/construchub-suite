// ===================================================================
// API ROUTE: /api/almacen/inventario
// ===================================================================
// Lista y gestiona items del inventario del almacén.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { inventarioRepository } from '@/data/repositories/almacen'
import { obtenerSesionActual, tienePermiso } from '@/infrastructure/auth/session'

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

    if (itemId) {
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
