// ===================================================================
// RUTA: /precons — MÓDULO PRECONSNAV MONTADO (F-D.3)
// ===================================================================
// El primer módulo de la suite en el shell: los componentes de
// @suite/modulo-preconsnav con su layout propio (proveedor de base,
// barra superior, sincronizador y SW) montados bajo /precons. La base
// se fija con NEXT_PUBLIC_PRECONS_BASE=/precons (next.config del
// shell) y la API de sync se proxya al despliegue de preconsnav
// (rewrites) mientras los datos viven en su base (F-D.6 consolida).
// ===================================================================
import type { Metadata, Viewport } from 'next'
import '@suite/modulo-preconsnav/estilos.css'
import {
  BarraSuperior,
  ProveedorBase,
  PuenteTelegram,
  RegistroSW,
  Sincronizador,
  VigiaActualizacion,
} from '@suite/modulo-preconsnav'
import Script from 'next/script'

export const metadata: Metadata = {
  title: { default: 'PreconsNav — Navegador del PRECONS III', template: '%s · PreconsNav' },
  description:
    'Navegador del PRECONS III (Resolución 173/2025, MICONS) para presupuestistas de la construcción en Cuba. Offline-first: funciona sin conexión.',
  applicationName: 'PreconsNav',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#16a34a' },
    { media: '(prefers-color-scheme: dark)', color: '#14532d' },
  ],
  width: 'device-width',
  initialScale: 1,
}

export default function LayoutPrecons({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      <BarraSuperior />
      <PuenteTelegram />
      <Sincronizador />
      <VigiaActualizacion />
      <RegistroSW />
      <ProveedorBase>{children}</ProveedorBase>
    </div>
  )
}
