'use client'

// ===================================================================
// ONBOARDING — recorrido de primer uso (Sprint 4 · Capa 2)
// Plan UI Nivel Dios · docs/UI-NIVEL-DIOS.md
// ===================================================================
// Se muestra UNA sola vez por navegador la primera vez que un
// usuario autenticado entra al dashboard. 3 pasos:
//   1. Bienvenida: qué es ConstrucHub.
//   2. Navegación: dock inferior, breadcrumb y ejercicio activo.
//   3. Estados: conexión online/offline, modo oscuro y novedades.
//
// Detalles de implementación:
//   · Visibilidad derivada de localStorage vía useSyncExternalStore
//     (snapshot de servidor = "ya visto") — sin setState en effect.
//   · El mismo patrón "mounted" que usa el shell (Sprint 2).
//   · Motion con la gramática global (compartidos/motion.ts) y
//     prefers-reduced-motion respetado.
// ===================================================================

import { useSyncExternalStore, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Building2, CalendarRange, Compass, LayoutDashboard, Moon,
  Sparkles, Wifi, ArrowLeft, ArrowRight, Check,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Button } from '../../../components/ui/button'
import { cn } from '../../../lib/utils'
import {
  useMotionReducido,
  transicionEntrada,
} from './motion'

const CLAVE_ONBOARDING = 'construchub-onboarding-v1'

const PASOS = [
  {
    titulo: 'Bienvenido a ConstrucHub',
    descripcion:
      'La plataforma para gestionar obras, certificaciones y almacén de tu negocio de construcción. Este recorrido rápido te muestra lo esencial en menos de un minuto.',
    icono: Building2,
    puntos: [
      'Todo se guarda por ejercicio contable (año)',
      'Funciona conectado o sin internet',
      'Tu rol define qué módulos ves',
    ],
  },
  {
    titulo: 'Navegación en dos zonas',
    descripcion:
      'Los módulos viven en el dock inferior (Obras, Almacén, Presupuestos…). Arriba están el módulo actual, el ejercicio activo y tus notificaciones.',
    icono: Compass,
    puntos: [
      'Dock inferior: módulos con iconos',
      'Header: ejercicio, notificaciones y conexión',
      'El breadcrumb muestra dónde estás',
    ],
  },
  {
    titulo: 'Estados que te acompañan',
    descripcion:
      'El indicador de conexión (online/offline) siempre está visible; lo que crees sin internet se sincroniza al reconectar. También puedes alternar el modo claro/oscuro.',
    icono: Wifi,
    puntos: [
      'Verde: conectado · Ámbar: sin internet',
      'Los cambios offline se sincronizan solos',
      'Cambia el tema con el botón de sol/luna',
    ],
  },
] as const

export function OnboardingPrimerUso({
  onVerNovedades,
}: {
  /** Abre la vista de novedades (changelog) desde el paso final. */
  onVerNovedades: () => void
}) {
  const reducido = useMotionReducido()

  // "¿Ya vio el onboarding?" — lectura de localStorage sin efectos:
  // el snapshot del servidor siempre dice "visto" (no se pinta en SSR)
  // y el del cliente lee el flag real. Con useSyncExternalStore no
  // hay setState-en-efecto ni parpadeo de hidratación.
  const yaVisto = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return localStorage.getItem(CLAVE_ONBOARDING) === '1'
      } catch {
        return true // sin localStorage (privado, etc.): no molestar
      }
    },
    () => true,
  )

  const [cerrado, setCerrado] = useState(false)
  const [paso, setPaso] = useState(0)

  const abierto = !yaVisto && !cerrado
  const esUltimo = paso === PASOS.length - 1
  const Paso = PASOS[paso].icono

  const cerrar = () => {
    try {
      localStorage.setItem(CLAVE_ONBOARDING, '1')
    } catch {
      // Sin localStorage: se cierra igual en esta sesión
    }
    setCerrado(true)
  }

  return (
    <Dialog open={abierto} onOpenChange={(abierto) => !abierto && cerrar()}>
      <DialogContent className="sm:max-w-md">
        <div className="flex flex-col gap-4">
          <DialogTitle className="flex items-center gap-2.5 text-lg font-semibold">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground">
              <Paso className="h-4.5 w-4.5" aria-hidden />
            </span>
            {PASOS[paso].titulo}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            {PASOS[paso].descripcion}
          </DialogDescription>

          {/* Puntos clave del paso */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.ul
              key={paso}
              initial={{ opacity: 0, y: reducido ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={transicionEntrada(reducido)}
              className="space-y-2"
            >
              {PASOS[paso].puntos.map((punto) => (
                <li key={punto} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <span className="text-muted-foreground">{punto}</span>
                </li>
              ))}
            </motion.ul>
          </AnimatePresence>

          {/* Referencias visuales del paso 2 (dock y header) */}
          {paso === 1 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-muted/30 p-3 text-[10px] font-medium text-muted-foreground">
              <span className="flex items-center gap-1 rounded-lg glass px-2 py-1">
                <LayoutDashboard className="h-3 w-3" aria-hidden /> Inicio
              </span>
              <span className="flex items-center gap-1 rounded-lg glass px-2 py-1">
                <Building2 className="h-3 w-3" aria-hidden /> Obras
              </span>
              <span className="flex items-center gap-1 rounded-lg glass px-2 py-1">
                <CalendarRange className="h-3 w-3" aria-hidden /> Ejercicio
                <span className="num-tabular font-bold">
                  {new Date().getFullYear()}
                </span>
              </span>
              <span className="flex items-center gap-1 rounded-lg glass px-2 py-1">
                <Wifi className="h-3 w-3" aria-hidden /> Online
              </span>
            </div>
          )}

          {/* Progreso + acciones — sesión 39: envuelve en móvil. En el
              paso final (Atrás + Ver novedades + Explorar la app) la
              fila no cabía en el ancho del diálogo y «Siguiente»/
              «Explorar la app» se desbordaban del contenedor. */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div
              className="flex items-center gap-1.5"
              role="progressbar"
              aria-valuenow={paso + 1}
              aria-valuemin={1}
              aria-valuemax={PASOS.length}
              aria-label={`Paso ${paso + 1} de ${PASOS.length}`}
            >
              {PASOS.map((_, i) => (
                <span
                  key={i}
                  aria-hidden
                  className={cn(
                    'h-1.5 rounded-full transition-all',
                    i === paso ? 'w-5 bg-primary' : 'w-1.5 bg-border',
                  )}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {paso > 0 && (
                <Button variant="outline" size="sm" onClick={() => setPaso(paso - 1)}>
                  <ArrowLeft className="mr-1 h-3.5 w-3.5" aria-hidden />
                  Atrás
                </Button>
              )}
              {esUltimo ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      cerrar()
                      onVerNovedades()
                    }}
                  >
                    <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden />
                    Ver novedades
                  </Button>
                  <Button size="sm" onClick={cerrar}>
                    Explorar la app
                    <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={() => setPaso(paso + 1)}>
                  Siguiente
                  <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
                </Button>
              )}
            </div>
          </div>

          <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground/70">
            <Moon className="h-3 w-3" aria-hidden />
            Puedes volver a ver esto desde Configuración; el historial de
            versiones está en el botón de novedades del header.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
