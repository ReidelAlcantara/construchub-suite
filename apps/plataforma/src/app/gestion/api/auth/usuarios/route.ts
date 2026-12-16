// ===================================================================
// API ROUTE: /api/auth/usuarios
// ===================================================================
// Devuelve la lista de usuarios activos para mostrar en la pantalla
// de acceso. NO requiere autenticación (es pública, pero solo
// expone id, nombre y rol — nunca el PIN).
// ===================================================================

import { NextResponse } from 'next/server'
import { listarUsuariosActivosUseCase } from '@gestion/infraestructura/container'

export async function GET() {
  try {
    const usuarios = await listarUsuariosActivosUseCase.ejecutar()
    return NextResponse.json({ usuarios })
  } catch (error) {
    console.error('[API] Error al listar usuarios activos:', error)
    return NextResponse.json(
      { error: 'Error al obtener la lista de usuarios' },
      { status: 500 },
    )
  }
}
