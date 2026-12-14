// ===================================================================
// PÁGINA PRINCIPAL - ConstrucHub
// ===================================================================
// Esta página actúa como orquestador de las vistas principales:
// 1. SplashScreen (al iniciar la app, durante su duración mínima)
// 2. WelcomeScreen (post-login, antes de mostrar el dashboard)
// 3. Landing page (cuando no hay sesión)
// 4. Dashboard (cuando hay sesión activa)
//
// El SplashScreen se muestra SIEMPRE al menos su duración mínima,
// sin importar cuándo termine la verificación de sesión. Esto evita
// que desaparezca antes de tiempo cuando no hay sesión (caso típico
// en que cargarSesion() responde en ~100ms).
//
// force-dynamic: la página usa cookies de sesión y no puede ser
// prerenderizada estáticamente.
// ===================================================================

'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useAuthViewModel } from '@suite/modulo-construchub/presentation/viewmodels/auth.viewmodel'
import { Hero } from '@suite/modulo-construchub/presentation/components/landing/hero'
import { ModulosSection } from '@suite/modulo-construchub/presentation/components/landing/modulos'
import { DiferencialesSection } from '@suite/modulo-construchub/presentation/components/landing/diferenciales'
import { Footer } from '@suite/modulo-construchub/presentation/components/landing/footer'
import { LoginDialog } from '@suite/modulo-construchub/presentation/components/auth/login-dialog'
import { DashboardShell } from '@suite/modulo-construchub/presentation/components/dashboard/dashboard-shell'
import { SplashScreen } from '@suite/modulo-construchub/presentation/components/splash/splash-screen'

export default function Home() {
  const { sesion, cargando, cargarSesion } = useAuthViewModel()
  const [loginOpen, setLoginOpen] = useState(false)
  // showSplash: el splash se muestra hasta que onComplete se dispara
  // (después de su duración mínima), sin importar cuándo termine cargarSesion.
  const [showSplash, setShowSplash] = useState(true)

  useEffect(() => {
    cargarSesion()
  }, [cargarSesion])

  // El splash SIEMPRE se muestra al menos su duración (1500ms).
  // La verificación de sesión (cargarSesion) corre en paralelo;
  // cuando el splash termina, oculta y revela landing/dashboard.
  if (showSplash) {
    return (
      <SplashScreen
        duracion={1500}
        onComplete={() => setShowSplash(false)}
      />
    )
  }

  // Mientras el splash se muestra, cargando pudo haber terminado ya.
  // Si todavía está cargando (poco probable), mostrar spinner simple.
  if (cargando) {
    return null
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
