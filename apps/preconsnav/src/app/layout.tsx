import type { Metadata, Viewport } from "next";
import Script from "next/script";
// F-C.5: tokens de diseño de la suite (@suite/ui, F-C.3). ANTES de
// globals.css para que la marca de PreconsNav pise el violeta/cian
// por defecto (ver el bloque de marca al final de globals.css).
import "@suite/ui/tokens.css";
import "./globals.css";
import { ProveedorBase } from "@/components/proveedor-base";
import BarraSuperior from "@/components/barra-superior";
import RegistroSW from "@/components/registro-sw";
import Sincronizador from "@/components/sincronizador";
import PuenteTelegram from "@/components/puente-telegram";
import { VigiaActualizacion } from "@/components/dialogo-actualizacion";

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
