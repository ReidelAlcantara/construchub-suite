// ===================================================================
// RUTA: / — la suite
// ===================================================================
// El primer módulo montado es PreconsNav (público, F-D.3): la portada
// del shell es el módulo. Con sesión activa se muestra el conmutador.
// ===================================================================
import { redirect } from 'next/navigation'
import { sesionActual } from '@/infraestructura/auth'

export default async function PaginaInicio() {
  const sesion = await sesionActual()
  if (sesion) redirect('/panel')
  redirect('/precons')
}
