// ===================================================================
// RUTA: /obra/obras — la lista de obras del inversionista
// ===================================================================
'use client'

import { Obras, useNavegacion } from '@suite/modulo-controlobra'

export default function PaginaObras() {
  const navigate = useNavegacion()
  return <Obras navigate={navigate} />
}
