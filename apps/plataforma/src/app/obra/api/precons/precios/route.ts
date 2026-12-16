// ===================================================================
// RUTA: /obra/api/precons/precios — FD-3 · validación de precios (F-E.2)
// ===================================================================
// «Validan los precios de presupuestos importados contra el renglón
// oficial, marcando desviaciones como precio modificado» (FD-3):
// los precios oficiales por lote de códigos para el módulo del
// inversionista — misma autorización pila dual que su API de sync
// (sesión de plataforma o secreto de servicio) y misma bandera FD-3.
// La comparación y el marcado los hace el módulo contra estos
// precios (vista de importación y pestaña de partidas).
// ===================================================================
import { NextResponse } from 'next/server'
import { autorizadoSync } from '@/servidor/controlobra/autorizacion'
import { plataformaConfigurada } from '@/infraestructura/auth'
import { fdHabilitado, flujoRevertido } from '@/infraestructura/flags'
import { preciosOficiales, versionBaseVigente } from '@/infraestructura/precons'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  if (!fdHabilitado('FD-3')) return flujoRevertido()
  if (!plataformaConfigurada()) {
    return NextResponse.json(
      {
        error:
          'BETTER_AUTH_SECRET no configurada: validación de precios inhabilitada (fail-closed)',
      },
      { status: 503 },
    )
  }
  if (!(await autorizadoSync(request.headers))) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const codigos = (new URL(request.url).searchParams.get('codigos') ?? '')
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)
    if (codigos.length === 0) {
      return NextResponse.json({ error: 'parámetro codigos requerido' }, { status: 400 })
    }
    if (codigos.length > 500) {
      return NextResponse.json({ error: 'máximo 500 códigos por lote' }, { status: 400 })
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
