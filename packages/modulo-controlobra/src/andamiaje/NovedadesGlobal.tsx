'use client'

// ===================================================================
// DIÁLOGO DE NOVEDADES — montaje global del layout (F-D.2)
// ===================================================================
// En el App de Vite el diálogo envolvía todas las vistas con el mismo
// hook; en Next vive en el layout con idéntico contrato.
// ===================================================================
import NovedadesDialog, { useNovedades } from '../views/NovedadesDialog'

export function NovedadesGlobal() {
  const [abierto, abrirNovedades] = useNovedades()
  return <NovedadesDialog abierto={abierto} onClose={() => abrirNovedades(false)} />
}
