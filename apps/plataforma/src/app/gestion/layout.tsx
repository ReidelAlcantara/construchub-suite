// ===================================================================
// RUTA: /gestion — MÓDULO CONSTRUCHUB MONTADO EN EL SHELL (F-D.5(c))
// ===================================================================
// «El módulo de gestión (38 modelos) entra en el shell» (plan, F-D.5):
// la capa de presentación completa de @suite/modulo-construchub bajo la
// sesión de plataforma — el guard del layout manda a /ingresar (patrón
// F-D.4 de /obra). Sus 103 rutas API viajan proxoyadas al despliegue
// que las hospeda (rewrites de /gestion/api/* — mismo origen, sin
// CORS): la cookie de plataforma viaja en cada fetch y el puente dual
// de F-D.1 la resuelve contra el usuario legacy en la base
// consolidada.
// El service worker y el aviso de actualización NO se montan (lección
// F-D.5(a): el canal de versiones vive SOLO en el despliegue dueño —
// el huésped es quien despliega); las fuentes, el tema y el sistema de
// diseño del módulo sí, en este layout (patrón F-D.3/F-D.4).
// ===================================================================
import type { Metadata, Viewport } from 'next'
import { redirect } from 'next/navigation'
import { Inter, Outfit, JetBrains_Mono } from 'next/font/google'
import { sesionActual } from '@/infraestructura/auth'
// F-D.5(c): pasada Tailwind autónoma del módulo (tokens claro/oscuro,
// primitivos y utilidades glass/neón) con su @source — lección
// F-D.3/F-D.4 sobre la detección de fuentes: la automática NO ve
// packages/* desde el huésped.
import '@suite/modulo-construchub/estilos.css'
import { Toaster } from '@suite/modulo-construchub/components/ui/toaster'
import { Toaster as SonnerToaster } from '@suite/modulo-construchub/components/ui/sonner'
import { QueryProvider, MotionProvider } from '@suite/modulo-construchub/presentation/providers'
import { ThemeProvider } from '@suite/modulo-construchub/presentation/components/theme-provider'
import { ConexionProvider } from '@suite/modulo-construchub/presentation/contexts/conexion-context'
import { InterceptorSesion401 } from '@suite/modulo-construchub/presentation/components/interceptor-sesion'

export const metadata: Metadata = {
  title: { default: 'ConstrucHub', template: '%s · ConstrucHub' },
  description:
    'Gestión integral de la inversión para el turismo (obras, cronogramas, almacén, facturación) — montada en el shell bajo la sesión de la suite.',
}

export const viewport: Viewport = {
  // El tema del módulo (violeta) mientras el shell no decide el suyo.
  themeColor: '#7c3aed',
  width: 'device-width',
  initialScale: 1,
}

const inter = Inter({ variable: '--font-sans', subsets: ['latin'], display: 'swap' })
const outfit = Outfit({ variable: '--font-display', subsets: ['latin'], display: 'swap' })
const jetbrainsMono = JetBrains_Mono({ variable: '--font-mono', subsets: ['latin'], display: 'swap' })

export default async function LayoutGestion({
  children,
}: {
  children: React.ReactNode
}) {
  const sesion = await sesionActual()
  if (!sesion) redirect('/ingresar')

  return (
    <div
      className={`${inter.variable} ${outfit.variable} ${jetbrainsMono.variable} min-h-dvh bg-background text-foreground antialiased`}
    >
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
        <QueryProvider>
          <MotionProvider>
            <ConexionProvider>
              <InterceptorSesion401 />
              {children}
              <Toaster />
              <SonnerToaster position="top-right" richColors />
            </ConexionProvider>
          </MotionProvider>
        </QueryProvider>
      </ThemeProvider>
    </div>
  )
}
