// ===================================================================
// PÁGINA PRINCIPAL - ConstrucHub
// ===================================================================
// Esta página actúa como orquestador de las vistas principales:
// 1. SplashScreen (al iniciar la app, mientras se verifica la sesión)
// 2. WelcomeScreen (post-login, antes de mostrar el dashboard)
// 3. Landing page (cuando no hay sesión)
// 4. Dashboard (cuando hay sesión activa)
//
// force-dynamic: la página usa cookies de sesión y no puede ser
// prerenderizada estáticamente.
// ===================================================================

'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { Hero } from '@/presentation/components/landing/hero'
import { ModulosSection } from '@/presentation/components/landing/modulos'
import { DiferencialesSection } from '@/presentation/components/landing/diferenciales'
import { Footer } from '@/presentation/components/landing/footer'
import { LoginDialog } from '@/presentation/components/auth/login-dialog'
import { DashboardShell } from '@/presentation/components/dashboard/dashboard-shell'
import { SplashScreen } from '@/presentation/components/splash/splash-screen'

export default function Home() {
  const { sesion, cargando, cargarSesion } = useAuthViewModel()
  const [loginOpen, setLoginOpen] = useState(false)
  // El SplashScreen se muestra UNA sola vez por sesión del navegador
  const [splashInicialMostrado, setSplashInicialMostrado] = useState(false)

  useEffect(() => {
    cargarSesion()
  }, [cargarSesion])

  // Mostrar SplashScreen solo en la primera carga (no en cada render)
  if (cargando && !splashInicialMostrado) {
    return (
      <SplashScreen
        duracion={1500}
        onComplete={() => setSplashInicialMostrado(true)}
      />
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
