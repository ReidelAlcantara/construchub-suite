// ===================================================================
// RUTA: /obra/obras/[id]/[[...rest]] — detalle, importar y reporte
// ===================================================================
// El mapa de rutas del módulo montado (idéntico al de la app raíz,
// F-D.2): las vistas vienen del paquete y la navegación se prefija
// sola (rutaInterna) — las URLs del módulo viven bajo /obra.
//
//   /obra/obras/{id}             → ObraDetalle (pestaña resumen)
//   /obra/obras/{id}/partidas|suplementos|certificaciones|
//                estadisticas|normativa → ObraDetalle con la pestaña
//   /obra/obras/{id}/importar/{tipo}     → Importar
//   /obra/obras/{id}/reporte             → Hoja resumen imprimible
// ===================================================================
'use client'

import { useParams } from 'next/navigation'
import {
  Importar,
  ObraDetalle,
  ReporteImprimible,
  useNavegacion,
} from '@suite/modulo-controlobra'

type Pestaña = 'resumen' | 'partidas' | 'suplementos' | 'certificaciones' | 'estadisticas' | 'normativa'

const PESTAÑAS: Pestaña[] = [
  'resumen',
  'partidas',
  'suplementos',
  'certificaciones',
  'estadisticas',
  'normativa',
]

export default function PaginaObra() {
  const ruta = useParams<{ id: string; rest?: string[] }>()
  const navigate = useNavegacion()
  const id = ruta.id
  const primer = ruta.rest?.[0]

  if (!primer) return <ObraDetalle id={id} tab="resumen" navigate={navigate} />
  if (primer === 'reporte') return <ReporteImprimible id={id} navigate={navigate} />
  if (primer === 'importar') {
    const tipo = ruta.rest?.[1] as 'contrato' | 'suplemento' | 'certificacion' | 'normativa' | undefined
    return <Importar obraId={id} tipoInicial={tipo} navigate={navigate} />
  }
  if (PESTAÑAS.includes(primer as Pestaña)) {
    return <ObraDetalle id={id} tab={primer as Pestaña} navigate={navigate} />
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-slate-400">Ruta no encontrada.</p>
    </div>
  )
}
