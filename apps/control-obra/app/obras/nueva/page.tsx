// ===================================================================
// RUTA: /obras/nueva — registro de obra
// ===================================================================
'use client'

import ObraNueva from '@/views/ObraNueva'
import { useNavegacion } from '@/navegacion'

export default function PaginaObraNueva() {
  const navigate = useNavegacion()
  return <ObraNueva navigate={navigate} />
}
