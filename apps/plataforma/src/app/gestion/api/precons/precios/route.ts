// ===================================================================
// RUTA: /gestion/api/precons/precios — FD-3 · precios oficiales (F-E.2)
// ===================================================================
// Los precios oficiales por lote de códigos (?codigos=a,b,c): el
// insumo de la «validación de precios de presupuestos importados
// contra el renglón oficial, marcando desviaciones como precio
// modificado» (FD-3) del lado de gestión y de cualquier consumidor de
// la suite. Tras la bandera FD-3.
// ===================================================================

import { NextResponse } from 'next/server'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { fdHabilitado, flujoRevertido } from '@/infraestructura/flags'
import { preciosOficiales, versionBaseVigente } from '@/infraestructura/precons'

export async function GET(request: Request) {
  if (!fdHabilitado('FD-3')) return flujoRevertido()
  const sesion = await obtenerSesionActual()
  if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })

  try {
    const codigos = (new URL(request.url).searchParams.get('codigos') ?? '')
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)
    if (codigos.length === 0) {
      return NextResponse.json({ error: 'Parámetro codigos requerido' }, { status: 400 })
    }
    if (codigos.length > 500) {
      return NextResponse.json({ error: 'Máximo 500 códigos por lote' }, { status: 400 })
    }
    const precios = await preciosOficiales(codigos)
    return NextResponse.json({
      precios,
      versionBaseVigente: await versionBaseVigente(),
    })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al leer precios'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
