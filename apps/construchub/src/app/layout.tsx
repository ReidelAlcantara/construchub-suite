// ===================================================================
// LAYOUT RAÍZ — ConstrucHub
// Fuentes: Outfit (display) + Inter (body) + JetBrains Mono (números)
// Tema: dual (claro/oscuro) con neón en ambos
// ===================================================================

import type { Metadata, Viewport } from "next"
import { Inter, Outfit, JetBrains_Mono } from "next/font/google"
// F-C.5: tokens de diseño de la suite (@suite/ui, F-C.3). ANTES de
// globals.css. ConstrucHub NO pisa la marca: el violeta/cian por
// defecto del sistema de tokens ES su paleta (los tokens nacieron de
// su shadcn OKLCH) — solo añade el comentario espejo en globals.css.
import "@suite/ui/tokens.css"
import "./globals.css"
// F-D.5(b): el sistema de diseño y las utilidades de componente del módulo
// viajan en su propia entrada CSS (patrón F-D.4): pasada Tailwind propia.
import "@suite/modulo-construchub/estilos.css"
import { Toaster } from '@suite/modulo-construchub/components/ui/toaster'
import { Toaster as SonnerToaster } from '@suite/modulo-construchub/components/ui/sonner'
import { QueryProvider, MotionProvider } from '@suite/modulo-construchub/presentation/providers'
import { ThemeProvider } from '@suite/modulo-construchub/presentation/components/theme-provider'
import { ServiceWorkerRegistration } from '@suite/modulo-construchub/presentation/components/sw-registration'
import { UpdateNotifier } from '@suite/modulo-construchub/presentation/components/update-notify/update-notifier'
import { ConexionProvider } from '@suite/modulo-construchub/presentation/contexts/conexion-context'
import { InterceptorSesion401 } from '@suite/modulo-construchub/presentation/components/interceptor-sesion'

const inter = Inter({ variable: "--font-sans", subsets: ["latin"], display: "swap" })
const outfit = Outfit({ variable: "--font-display", subsets: ["latin"], display: "swap" })
const jetbrainsMono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], display: "swap" })

export const metadata: Metadata = {
  title: "ConstrucHub — Gestión integral para la construcción turística en Cuba",
  description: "Plataforma de gestión para el sector de la construcción en turismo.",
  manifest: "/manifest.json",
  applicationName: "ConstrucHub",
  // v1.36.0: icono de la app (favicon + apple-touch) servido desde
  // src/app/icon.png y src/app/apple-icon.png (App Router los inyecta
  // automáticamente en el <head> con todos sus tamaños).
}

export const viewport: Viewport = {
  themeColor: "#7c3aed",
  width: "device-width",
  initialScale: 1,
  // WCAG 1.4.4: NO limitar el zoom. Usuarios con baja visión necesitan
  // poder agrandar la pantalla. maximumScale:1 y userScalable:false
  // son una violación directa de accesibilidad.
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className={`${inter.variable} ${outfit.variable} ${jetbrainsMono.variable} antialiased bg-background text-foreground`}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <QueryProvider>
            <MotionProvider>
              <ConexionProvider>
                <InterceptorSesion401 />
                {children}
                <Toaster />
                <SonnerToaster position="top-right" richColors />
                <ServiceWorkerRegistration />
                <UpdateNotifier />
              </ConexionProvider>
            </MotionProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
