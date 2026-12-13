// ===================================================================
// RUTA: /obra — MÓDULO CONTROL DE OBRA MONTADO EN EL SHELL (F-D.4)
// ===================================================================
// «El módulo del inversionista vive bajo la sesión de plataforma» (plan,
// F-D.4): sin sesión activa el árbol redirige a /ingresar — la pila dual
// de autorización de /obra/api/sync se apoya en la MISMA sesión (la
// cookie viaja en cada fetch same-origin del motor del módulo).
// El andamiaje del módulo (novedades + auto-sync) viene del paquete;
// su service worker NO (el SW/manifest son del huésped mientras el
// shell no decida su PWA — el componente ya se autoprotege).
// ===================================================================
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { sesionActual } from '@/infraestructura/auth'
import { NovedadesGlobal, VigiaAutoSync } from '@suite/modulo-controlobra'

export const metadata: Metadata = {
  title: { default: 'Control de Obra', template: '%s · Control de Obra' },
  description:
    'Control de obra y certificaciones PRECONS III para el inversionista — bajo la sesión de la suite.',
}

export default async function LayoutObra({ children }: { children: React.ReactNode }) {
  const sesion = await sesionActual()
  if (!sesion) redirect('/ingresar')

  return (
    <div
      className="min-h-dvh"
      style={{ fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif" }}
    >
      {children}
      <NovedadesGlobal />
      <VigiaAutoSync />
    </div>
  )
}
