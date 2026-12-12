import type { Metadata, Viewport } from "next";
import Script from "next/script";
// F-C.5: tokens de diseño de la suite (@suite/ui, F-C.3) ANTES de los
// estilos del módulo para que la marca de PreconsNav pise el violeta/
// cian por defecto (ver el bloque de marca al final del css). F-D.3:
// globals.css viajó con el módulo a @suite/modulo-preconsnav/estilos.css.
import "@suite/ui/tokens.css";
import "@suite/modulo-preconsnav/estilos.css";
// F-D.3: el módulo vive en @suite/modulo-preconsnav.
import { ProveedorBase } from "@suite/modulo-preconsnav";
import { BarraSuperior } from "@suite/modulo-preconsnav";
import { RegistroSW } from "@suite/modulo-preconsnav";
import { Sincronizador } from "@suite/modulo-preconsnav";
import { PuenteTelegram } from "@suite/modulo-preconsnav";
import { VigiaActualizacion } from "@suite/modulo-preconsnav";

/** Metadatos de la PWA (nombre, colores, manifest). */
export const metadata: Metadata = {
  title: {
    default: "PreconsNav — Navegador del PRECONS III",
    template: "%s · PreconsNav",
  },
  description:
    "Navegador del PRECONS III (Resolución 173/2025, MICONS) para presupuestistas de la construcción en Cuba. Offline-first: funciona sin conexión.",
  applicationName: "PreconsNav",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/iconos/icono-192.png", sizes: "192x192", type: "image/png" },
      { url: "/iconos/icono-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/iconos/icono-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#16a34a" },
    { media: "(prefers-color-scheme: dark)", color: "#14532d" },
  ],
  width: "device-width",
  initialScale: 1,
};

/** Layout raíz: registra el service worker, provee la base local y monta la barra superior. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        {/* SDK oficial de Telegram Mini Apps (F4): se carga primero para que Telegram
            reconozca la app; fuera de Telegram es un script inerte (lo usa <PuenteTelegram/>) */}
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
        <RegistroSW />
        <ProveedorBase>
          <PuenteTelegram />
          <BarraSuperior />
          <main>{children}</main>
          {/* Sincronización por diffs: verifica novedades cuando hay red (F2) */}
          <Sincronizador />
          {/* Diálogo de nueva versión de la app (web y escritorio) */}
          <VigiaActualizacion />
        </ProveedorBase>
      </body>
    </html>
  );
}
