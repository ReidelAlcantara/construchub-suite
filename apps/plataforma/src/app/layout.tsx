// ===================================================================
// LAYOUT RAÍZ — el shell de la suite (F-D.3 · sesión 27)
// ===================================================================
// Sesión 27: además de los tokens, las CLASES de componentes de
// @suite/ui (.ui-insignia, .ui-boton…): el panel las usa para vestir
// el conmutador con el ADN completo de la suite (tokens + clases).
// Sesión 31: PWA del shell — manifest + iconos + registro del SW.
// Sesión 38: apple-touch-icon opaco (iOS no respeta transparencia y
// pintaba las esquinas de negro) y maskable dedicado en el manifest
// (Android recortaba las esquinas transparentes del "any maskable").
// ===================================================================
import type { Metadata, Viewport } from 'next'
import '@suite/ui/tokens.css'
import '@suite/ui/componentes.css'
import './globals.css'
import RegistroSW from './registro-sw'

export const metadata: Metadata = {
  title: { default: 'ConstruHub Suite', template: '%s · ConstruHub Suite' },
  description:
    'La suite unificada para el sector de la construcción en Cuba: PreconsNav, Control de Obra y ConstrucHub bajo una sola sesión de plataforma.',
  applicationName: 'ConstruHub Suite',
  // PWA del shell: instalable como app (manifest + SW con scope raíz)
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
}

export const viewport: Viewport = {
  themeColor: '#0b0f1a',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        {children}
        <RegistroSW />
      </body>
    </html>
  )
}
