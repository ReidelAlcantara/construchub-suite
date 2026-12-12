// ===================================================================
// RUTA: /ingresar — acceso con la identidad de plataforma (F-D.3)
// ===================================================================
// Correo+contraseña (Better Auth vía fetch a /api/auth/sign-in/email,
// con Origin de navegador). El alta de usuarios es administrativa
// (desde ConstrucHub, PATCH /api/usuarios/[id] con credencialesPlataforma
// — F-D.1); no hay registro público, por diseño.
// ===================================================================
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { sesionActual } from '@/infraestructura/auth'
import FormularioIngreso from '@/app/ingresar/formulario'

export const metadata: Metadata = { title: 'Iniciar sesión' }

export default async function PaginaIngresar() {
  const sesion = await sesionActual()
  if (sesion) redirect('/panel')
  return <FormularioIngreso />
}
