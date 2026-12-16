// ===================================================================
// LAYOUT RAÍZ — el shell de la suite (F-D.3 · sesión 27)
// ===================================================================
// Sesión 27: además de los tokens, las CLASES de componentes de
// @suite/ui (.ui-insignia, .ui-boton…): el panel las usa para vestir
// el conmutador con el ADN completo de la suite (tokens + clases).
// ===================================================================
import type { Metadata, Viewport } from 'next'
import '@suite/ui/tokens.css'
import '@suite/ui/componentes.css'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'ConstruHub Suite', template: '%s · ConstruHub Suite' },
  description:
    'La suite unificada para el sector de la construcción en Cuba: PreconsNav, Control de Obra y ConstrucHub bajo una sola sesión de plataforma.',
  applicationName: 'ConstruHub Suite',
}

export const viewport: Viewport = {
  themeColor: '#0b0f1a',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  )
}
