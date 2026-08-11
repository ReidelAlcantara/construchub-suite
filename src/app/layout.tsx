// ===================================================================
// LAYOUT RAÍZ - ConstrucHub
// ===================================================================
// Fuentes: Outfit (display) + Inter (body) + JetBrains Mono (números)
// Tema: oscuro futurista por defecto (sin toggle)
// ===================================================================

import type { Metadata, Viewport } from "next"
import { Inter, Outfit, JetBrains_Mono } from "next/font/google"
import "./globals.css"
import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "@/components/ui/sonner"
import { QueryProvider } from "@/presentation/providers"
import { ServiceWorkerRegistration } from "@/presentation/components/sw-registration"

// Inter para texto del cuerpo (legible en pantalla).
const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
})

// Outfit para titulares (moderna, geométrica, futurista).
const outfit = Outfit({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
})

// JetBrains Mono para valores numéricos/moneda (tech look).
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
})

export const metadata: Metadata = {
  title: "ConstrucHub — Gestión integral para la construcción turística en Cuba",
  description:
    "Plataforma de gestión para el sector de la construcción en turismo. Controle obras, recursos y ejercicios contables con total aislamiento de datos.",
  keywords: [
    "ConstrucHub",
    "construcción",
    "turismo",
    "Cuba",
    "gestión de obras",
    "ejercicios contables",
    "sector construcción",
  ],
  authors: [{ name: "Reidel Alcantara" }],
  manifest: "/manifest.json",
  applicationName: "ConstrucHub",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ConstrucHub",
  },
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-192.svg",
  },
  openGraph: {
    title: "ConstrucHub",
    description: "Gestión integral para la construcción turística en Cuba",
    type: "website",
  },
}

export const viewport: Viewport = {
  themeColor: "#0a0e14",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className="dark" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${outfit.variable} ${jetbrainsMono.variable} antialiased bg-background text-foreground`}
      >
        <QueryProvider>
          {children}
          <Toaster />
          <SonnerToaster position="top-right" richColors />
          <ServiceWorkerRegistration />
        </QueryProvider>
      </body>
    </html>
  )
}
