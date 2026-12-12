// ===================================================================
// RUTA: /obras — la lista de obras del inversionista
// ===================================================================
'use client'

import Obras from '@/views/Obras'
import { useNavegacion } from '@/navegacion'

export default function PaginaObras() {
  const navigate = useNavegacion()
  return <Obras navigate={navigate} />
}
