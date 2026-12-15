// ===================================================================
// RUTA: /gestion — arranque del módulo (F-D.5(c))
// ===================================================================
// El mismo orquestador de vistas de la app raíz (capas finas, F-D.5(b)),
// montado bajo sesión de plataforma: splash → sesión del módulo (la
// cookie de plataforma viaja al proxy y la pila dual de F-D.1 la
// puentea al legado) → dashboard; sin sesión del módulo, la landing
// con su diálogo de acceso. El guard de la sesión de plataforma vive
// en el layout: aquí nunca se llega sin ella.
// ===================================================================
'use client'

import { useEffect, useState } from 'react'
import { useAuthViewModel } from '@suite/modulo-construchub/presentation/viewmodels/auth.viewmodel'
import { Hero } from '@suite/modulo-construchub/presentation/components/landing/hero'
import { ModulosSection } from '@suite/modulo-construchub/presentation/components/landing/modulos'
import { DiferencialesSection } from '@suite/modulo-construchub/presentation/components/landing/diferenciales'
import { Footer } from '@suite/modulo-construchub/presentation/components/landing/footer'
import { LoginDialog } from '@suite/modulo-construchub/presentation/components/auth/login-dialog'
import { DashboardShell } from '@suite/modulo-construchub/presentation/components/dashboard/dashboard-shell'
import { SplashScreen } from '@suite/modulo-construchub/presentation/components/splash/splash-screen'

export default function PaginaGestion() {
  const { sesion, cargando, cargarSesion } = useAuthViewModel()
  const [loginOpen, setLoginOpen] = useState(false)
  // showSplash: el splash se muestra hasta que onComplete se dispara
  // (después de su duración mínima), sin importar cuándo termine
  // cargarSesion.
  const [showSplash, setShowSplash] = useState(true)

  useEffect(() => {
    cargarSesion()
  }, [cargarSesion])

  // El splash SIEMPRE se muestra al menos su duración (1500ms).
  if (showSplash) {
    return (
      <SplashScreen
        duracion={1500}
        onComplete={() => setShowSplash(false)}
      />
    )
  }

  // Mientras el splash se muestra, cargando pudo haber terminado ya.
  // Si todavía está cargando (poco probable), no mostrar nada.
  if (cargando) {
    return null
  }

  // Si hay sesión del módulo, mostrar el dashboard.
  if (sesion) {
    return <DashboardShell />
  }

  // Sin sesión del módulo: la landing con su diálogo de acceso.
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
