// ===================================================================
// LAYOUT RAÍZ — Control de Obra en Next.js 16 (F-D.2)
// ===================================================================
// Port de index.html + src/main.tsx (Vite): fuentes, PWA (manifest +
// service worker) y el arranque del auto-sync. Las vistas no cambian;
// el andamiaje sí. Orden de CSS idéntico al de F-C.5: los tokens de
// @suite/ui ANTES de index.css para que la marca azul constructiva/ámbar
// pise el violeta/cian por defecto (cascada).
// ===================================================================
import type { Metadata, Viewport } from 'next'
import '@suite/ui/tokens.css'
import '@/index.css'
import RegistroSW from '@/andamiaje/RegistroSW'
import { VigiaAutoSync } from '@/andamiaje/VigiaAutoSync'
import { NovedadesGlobal } from '@/andamiaje/NovedadesGlobal'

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
