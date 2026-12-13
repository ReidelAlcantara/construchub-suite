// ===================================================================
// RUTA: /obra/config — catálogos (constructores, objetos, ubicaciones…)
// ===================================================================
'use client'

import { Configuracion, useNavegacion } from '@suite/modulo-controlobra'

export default function PaginaConfiguracion() {
  const navigate = useNavegacion()
  return <Configuracion navigate={navigate} />
}
