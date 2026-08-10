// ===================================================================
// PÁGINA PRINCIPAL - ConstrucHub
// ===================================================================
// Esta página actúa como orquestador de las tres vistas principales:
// 1. Landing page (cuando no hay sesión).
// 2. Dashboard (cuando hay sesión activa).
//
// El estado de carga inicial evita parpadeos (flash) al verificar
// la sesión al cargar la página.
//
// force-dynamic: la página usa cookies de sesión y no puede ser
// prerenderizada estáticamente.
// ===================================================================

'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { Hero } from '@/presentation/components/landing/hero'
import { ModulosSection } from '@/presentation/components/landing/modulos'
import { DiferencialesSection } from '@/presentation/components/landing/diferenciales'
import { Footer } from '@/presentation/components/landing/footer'
import { LoginDialog } from '@/presentation/components/auth/login-dialog'
import { DashboardShell } from '@/presentation/components/dashboard/dashboard-shell'

export default function Home() {
  const { sesion, cargando, cargarSesion } = useAuthViewModel()
  const [loginOpen, setLoginOpen] = useState(false)

  // Al montar la página, verificar si hay sesión activa.
  useEffect(() => {
    cargarSesion()
  }, [cargarSesion])

  // Pantalla de carga inicial (evita flash de contenido).
  if (cargando) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Cargando ConstrucHub...
          </p>
        </motion.div>
      </div>
    )
  }

  // Si hay sesión activa, mostrar el dashboard.
  if (sesion) {
    return <DashboardShell />
  }

  // Si no hay sesión, mostrar la landing page.
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Hero onAcceder={() => setLoginOpen(true)} />
      <ModulosSection />
      <DiferencialesSection />
      <Footer />
      <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} />
    </div>
  )
}
