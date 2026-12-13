// ===================================================================
// LAYOUT RAÍZ — Control de Obra en Next.js 16 (F-D.4: capa fina)
// ===================================================================
// F-D.2 portó index.html+main.tsx a este layout; F-D.4 deja la app en
// CAPAS FINAS: las vistas y el andamiaje viven en @suite/modulo-
// controlobra (el mismo código, ahora montable); la app aporta rutas,
// API, Prisma y los assets PWA. El módulo compila SU pasada de Tailwind
// (estilos.css es entrada autónoma); la app compila la de sus archivos.
// ===================================================================
import type { Metadata, Viewport } from 'next'
import '@suite/ui/tokens.css'
import '@/index.css'
import '@suite/modulo-controlobra/estilos.css'
import { NovedadesGlobal, RegistroSW, VigiaAutoSync } from '@suite/modulo-controlobra'

export const metadata: Metadata = {
  title: 'Control de Obra · Inversionista',
  description:
    'Control de obra y certificaciones PRECONS III para el inversionista — Cuba',
  applicationName: 'Control de Obra',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/icon-192.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#0b1220',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-dvh antialiased">
        {children}
        <NovedadesGlobal />
        <RegistroSW />
        <VigiaAutoSync />
      </body>
    </html>
  )
}
