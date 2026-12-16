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
// -------------------------------------------------------------------
// FIX de la sesión 27 (reporte del orquestador): la pasada Tailwind del
// módulo (estilos.css — utilidades + design system glass + su marca)
// NO se importaba aquí, y /obra se renderizaba SIN estilos (HTML crudo:
// sin .flex, sin .glass, sin botones). El patrón correcto ya existía en
// los otros dos montajes: /precons y /gestion importan SU estilos.css en
// el layout del módulo (lección F-D.3/F-D.4 sobre la detección de
// fuentes de Tailwind: la automática NO ve packages/* desde el huésped).
// Con ella viene la FUENTE Inter del módulo (next/font) y el FONDO azul
// profundo que la app raíz pone en <body> — aquí va en el envoltorio del
// montaje (un módulo montado no pisa el cuerpo de su huésped; las reglas
// de documento viven en cada app: apps/control-obra/src/index.css).
// ===================================================================
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Inter } from 'next/font/google'
import { sesionActual } from '@/infraestructura/auth'
import { NovedadesGlobal, VigiaAutoSync } from '@suite/modulo-controlobra'
import '@suite/modulo-controlobra/estilos.css'

export const metadata: Metadata = {
  title: { default: 'Control de Obra', template: '%s · Control de Obra' },
  description:
    'Control de obra y certificaciones PRECONS III para el inversionista — bajo la sesión de la suite.',
}

// La fuente del módulo (su @theme --font-sans es Inter): se carga aquí
// para que las vistas tipografien igual que en la app raíz.
const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' })

// El fondo del módulo (apps/control-obra/src/index.css lo pone en body):
// gradiente azul-profundo con orbes luminosos, PISADO al envoltorio del
// montaje — los tokens (--bg-0/--bg-1/--text) llegan con estilos.css.
const FONDO_MODULO = {
  background: [
    'radial-gradient(1200px 800px at 85% -10%, rgba(56, 189, 248, 0.14), transparent 60%)',
    'radial-gradient(900px 700px at -10% 110%, rgba(245, 158, 11, 0.08), transparent 55%)',
    'radial-gradient(700px 500px at 50% 50%, rgba(14, 165, 233, 0.05), transparent 60%)',
    'linear-gradient(160deg, var(--bg-1, #0b1220) 0%, var(--bg-0, #060b16) 100%)',
  ].join(', '),
  backgroundAttachment: 'fixed',
  color: 'var(--text, #e8eefc)',
} as const

export default async function LayoutObra({ children }: { children: React.ReactNode }) {
  const sesion = await sesionActual()
  if (!sesion) redirect('/ingresar')

  return (
    <div
      className={`${inter.variable} min-h-dvh antialiased`}
      style={{
        ...FONDO_MODULO,
        fontFamily: "var(--font-inter), 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
      }}
    >
      {children}
      <NovedadesGlobal />
      <VigiaAutoSync />
    </div>
  )
}
