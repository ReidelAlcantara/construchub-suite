// ===================================================================
// APP RAÍZ — ConstrucHub Desktop
// ===================================================================
// Orquestador idéntico al page.tsx de la web:
//   1. SplashScreen (siempre ≥ su duración mínima)
//   2. Dashboard (si hay sesión activa)
//   3. Landing + LoginDialog (si no hay sesión)
// ===================================================================

import { useEffect, useState } from 'react'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { Hero } from '@/presentation/components/landing/hero'
import { ModulosSection } from '@/presentation/components/landing/modulos'
import { DiferencialesSection } from '@/presentation/components/landing/diferenciales'
import { Footer } from '@/presentation/components/landing/footer'
import { LoginDialog } from '@/presentation/components/auth/login-dialog'
import { DashboardShell } from '@/presentation/components/dashboard/dashboard-shell'
import { SplashScreen } from '@/presentation/components/splash/splash-screen'

export default function App() {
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
    return <SplashScreen duracion={1500} onComplete={() => setShowSplash(false)} />
  }

  // Mientras el splash se muestra, cargando pudo haber terminado ya.
  // Si todavía está cargando (poco probable), no renderizar nada aún.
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
