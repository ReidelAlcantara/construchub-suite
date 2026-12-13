// ===================================================================
// RUTA: /obra/obras/nueva — registro de obra
// ===================================================================
'use client'

import { ObraNueva, useNavegacion } from '@suite/modulo-controlobra'

export default function PaginaObraNueva() {
  const navigate = useNavegacion()
  return <ObraNueva navigate={navigate} />
}
