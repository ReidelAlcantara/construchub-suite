// ===================================================================
// LAYOUT RAÍZ - ConstrucHub
// ===================================================================
// Configura los metadatos SEO, fuentes, temas (claro/oscuro) y los
// providers globales (React Query, Toaster).
// ===================================================================

import type { Metadata, Viewport } from "next"
import { Inter, Space_Grotesk } from "next/font/google"
import "./globals.css"
import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "@/components/ui/sonner"
import { QueryProvider } from "@/presentation/providers"
import { ThemeProvider } from "@/presentation/components/theme-provider"
import { ServiceWorkerRegistration } from "@/presentation/components/sw-registration"

// Inter para texto (legible en pantalla).
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
})

// Space Grotesk para titulares (le da personalidad moderna).
const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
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
    statusBarStyle: "default",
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
  themeColor: "#0a0a0a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${spaceGrotesk.variable} antialiased bg-background text-foreground`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <QueryProvider>
            {children}
            <Toaster />
            <SonnerToaster position="top-right" richColors />
            <ServiceWorkerRegistration />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
