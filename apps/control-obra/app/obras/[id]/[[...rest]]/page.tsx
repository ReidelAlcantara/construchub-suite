// ===================================================================
// RUTA: /obras/[id]/[[...rest]] — detalle, importar y reporte
// ===================================================================
// El corazón del port del router propio (F-D.2): parseHash vivía en
// src/router.ts (hash) y aquí es el mapa de rutas de archivo:
//
//   /obras/{id}                      → ObraDetalle (pestaña resumen)
//   /obras/{id}/partidas|suplementos|certificaciones|estadisticas|
//            normativa               → ObraDetalle con la pestaña
//   /obras/{id}/importar/{tipo}      → Importar (contrato|suplemento|
//                                      certificacion|normativa)
//   /obras/{id}/importar             → Importar (sin tipo: la vista
//                                      preselecciona contrato, igual
//                                      que en el router propio)
//   /obras/{id}/reporte               → Hoja de resumen imprimible
// ===================================================================
'use client'

import { useParams } from 'next/navigation'
import ObraDetalle from '@/views/ObraDetalle'
import Importar from '@/views/Importar'
import ReporteImprimible from '@/views/ReporteImprimible'
import { useNavegacion } from '@/navegacion'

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

  // El mapa de rutas: cada vista recibe EXACTAMENTE los mismos props
  // que le pasaba App.tsx en Vite.
  if (!primer) return <ObraDetalle id={id} tab="resumen" navigate={navigate} />
  if (primer === 'reporte') return <ReporteImprimible id={id} navigate={navigate} />
  if (primer === 'importar') {
    const tipo = ruta.rest?.[1] as 'contrato' | 'suplemento' | 'certificacion' | 'normativa' | undefined
    return <Importar obraId={id} tipoInicial={tipo} navigate={navigate} />
  }
  if (PESTAÑAS.includes(primer as Pestaña)) {
    return <ObraDetalle id={id} tab={primer as Pestaña} navigate={navigate} />
  }

  // Ruta desconocida: el router propio caía al splash; el de archivo
  // devuelve 404 (mismo espíritu, semántica HTTP correcta).
  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-slate-400">Ruta no encontrada.</p>
    </div>
  )
}
