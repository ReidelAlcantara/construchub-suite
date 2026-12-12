// ===================================================================
// RUTA: /config — catálogos (constructores, objetos, ubicaciones…)
// ===================================================================
'use client'

import Configuracion from '@/views/Configuracion'
import { useNavegacion } from '@/navegacion'

export default function PaginaConfiguracion() {
  const navigate = useNavegacion()
  return <Configuracion navigate={navigate} />
}
