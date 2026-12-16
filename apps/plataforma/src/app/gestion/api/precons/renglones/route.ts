// ===================================================================
// RUTA: /gestion/api/precons/renglones — FD-4 · búsqueda oficial (F-E.2)
// ===================================================================
// «Los renglones oficiales rellenan PresupuestoObra/ModeloPrecons3 sin
// digitar precios»: el buscador de renglones oficiales del PRECONS III
// (vistas del esquema precons de la base consolidada) que alimenta el
// diálogo de renglones de los presupuestos de gestión. Tras la bandera
// FD-4; si la base no tiene el catálogo PRECONS responde
// { disponible: false } en lugar de romper.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { fdHabilitado, flujoRevertido } from '@/infraestructura/flags'
import { buscarRenglonesOficiales, versionBaseVigente } from '@/infraestructura/precons'

export async function GET(request: NextRequest) {
  if (!fdHabilitado('FD-4')) return flujoRevertido()
  const sesion = await obtenerSesionActual()
  if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })

  try {
    const q = new URL(request.url).searchParams.get('q') ?? ''
    const limite = Math.min(Number(new URL(request.url).searchParams.get('limite') ?? 40) || 40, 100)
    const renglones = await buscarRenglonesOficiales(q, limite)
    if (renglones === null) {
      return NextResponse.json({
        disponible: false,
        renglones: [],
        mensaje: 'Esta base no tiene el catálogo PRECONS (esquema precons)',
      })
    }
    return NextResponse.json({
      disponible: true,
      renglones,
      versionBaseVigente: await versionBaseVigente(),
    })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al buscar renglones'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
