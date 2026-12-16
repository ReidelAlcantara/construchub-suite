// ===================================================================
// COMPONENTE: CampanaNotificaciones — icono de campana en header
// ===================================================================
// Muestra un badge con notificaciones no leídas. Al hacer clic,
// despliega un panel con la lista de notificaciones.
//
// Tipos de alertas:
//   - SOBREGIRO (rojo): contratos sobregirados
//   - PENDIENTE_PAGO (ámbar): certificaciones pendientes
//   - SIN_ACTIVIDAD (azul): obras sin movimiento en 30 días
//   - INVENTARIO_BAJO (naranja): items agotados o bajo stock
//   - CRONOGRAMA_ATRASO (cian): ruta crítica atrasada o pronóstico
//     fuera del plazo en el cronograma de un objeto (v1.34.0)
//   - SISTEMA (violeta): notificaciones del sistema
//   - INFO (gris): información general
// ===================================================================

'use client'

import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Bell, Check, CheckCheck, AlertTriangle, Clock, Building2,
  Package, Info, X, ChevronRight, CalendarClock, TrendingUp,
} from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { Badge } from '../../../components/ui/badge'
import {
  useNotificaciones, useMarcarLeida, useMarcarTodasLeidas,
  type NotificacionItem, type TipoNotificacion,
} from '../../viewmodels/notificaciones.viewmodel'
import { cn } from '../../../lib/utils'
import { toast } from 'sonner'

function formatTiempo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'ahora'
  if (min < 60) return `hace ${min} min`
  const horas = Math.floor(min / 60)
  if (horas < 24) return `hace ${horas} h`
  const dias = Math.floor(horas / 24)
  if (dias < 7) return `hace ${dias} d`
  return new Date(iso).toLocaleDateString('es-CU', { day: '2-digit', month: 'short' })
}

const ICONOS: Record<TipoNotificacion, typeof Bell> = {
  SOBREGIRO: AlertTriangle,
  PENDIENTE_PAGO: Clock,
  SIN_ACTIVIDAD: Building2,
  INVENTARIO_BAJO: Package,
  CRONOGRAMA_ATRASO: CalendarClock,
  EXCESO_OBRA: TrendingUp,
  SISTEMA: Bell,
  INFO: Info,
}

const COLORES: Record<TipoNotificacion, { bg: string; text: string; border: string }> = {
  SOBREGIRO: { bg: 'bg-red-500/10', text: 'text-red-500', border: 'border-red-500/20' },
  PENDIENTE_PAGO: { bg: 'bg-amber-500/10', text: 'text-amber-500', border: 'border-amber-500/20' },
  SIN_ACTIVIDAD: { bg: 'bg-blue-500/10', text: 'text-blue-500', border: 'border-blue-500/20' },
  INVENTARIO_BAJO: { bg: 'bg-orange-500/10', text: 'text-orange-500', border: 'border-orange-500/20' },
  CRONOGRAMA_ATRASO: { bg: 'bg-cyan-500/10', text: 'text-cyan-500', border: 'border-cyan-500/20' },
  EXCESO_OBRA: { bg: 'bg-rose-500/10', text: 'text-rose-500', border: 'border-rose-500/20' },
  SISTEMA: { bg: 'bg-violet-500/10', text: 'text-violet-500', border: 'border-violet-500/20' },
  INFO: { bg: 'bg-muted/30', text: 'text-muted-foreground', border: 'border-border' },
}

interface CampanaNotificacionesProps {
  onNavegar?: (vista: string) => void
}

export function CampanaNotificaciones({ onNavegar }: CampanaNotificacionesProps) {
  const { data, isLoading } = useNotificaciones()
  const marcarLeida = useMarcarLeida()
  const marcarTodas = useMarcarTodasLeidas()
  const [abierto, setAbierto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const notificaciones = data?.notificaciones ?? []
  const noLeidas = data?.noLeidas ?? 0

  // Cerrar al hacer clic fuera
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setAbierto(false)
      }
    }
    if (abierto) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [abierto])

  const handleClickNotificacion = async (notif: NotificacionItem) => {
    if (!notif.leida) {
      await marcarLeida.mutateAsync(notif.id)
    }
    if (notif.link && onNavegar) {
      onNavegar(notif.link)
      setAbierto(false)
    }
  }

  const handleMarcarTodas = async () => {
    try {
      await marcarTodas.mutateAsync()
      toast.success('Todas las notificaciones marcadas como leídas')
    } catch {
      toast.error('Error al marcar notificaciones')
    }
  }

  return (
    <div ref={ref} className="relative">
      {/* Botón campana */}
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 relative"
        onClick={() => setAbierto(!abierto)}
        title="Notificaciones"
        aria-label={noLeidas > 0 ? `Notificaciones: ${noLeidas} sin leer` : 'Notificaciones'}
        aria-expanded={abierto}
      >
        <Bell className="h-4 w-4" aria-hidden />
        {noLeidas > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[9px] font-bold flex items-center justify-center"
            aria-hidden
          >
            {noLeidas > 99 ? '99+' : noLeidas}
          </motion.span>
        )}
        {noLeidas > 0 && (
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-destructive animate-ping" aria-hidden />
        )}
      </Button>

      {/* Panel desplegable */}
      <AnimatePresence>
        {abierto && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="absolute right-0 top-12 w-[360px] max-w-[calc(100vw-2rem)] glass-strong rounded-2xl border border-border shadow-2xl overflow-hidden z-50"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-3 border-b border-border/30">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary" />
                <span className="font-display font-semibold text-sm">Notificaciones</span>
                {noLeidas > 0 && (
                  <Badge variant="destructive" className="text-[9px] h-4 min-w-4 px-1 flex items-center justify-center">
                    {noLeidas}
                  </Badge>
                )}
              </div>
              {noLeidas > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={handleMarcarTodas}
                  disabled={marcarTodas.isPending}
                >
                  <CheckCheck className="mr-1 h-3 w-3" />
                  Marcar todas
                </Button>
              )}
            </div>

            {/* Lista */}
            <div className="max-h-[400px] overflow-y-auto">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="h-5 w-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              ) : notificaciones.length === 0 ? (
                <div className="text-center py-8 px-4">
                  <Bell className="h-10 w-10 mx-auto mb-2 text-muted-foreground/30" />
                  <p className="text-xs text-muted-foreground">No hay notificaciones</p>
                </div>
              ) : (
                <div className="divide-y divide-border/20">
                  {notificaciones.map((notif) => {
                    const Icon = ICONOS[notif.tipo]
                    const color = COLORES[notif.tipo]
                    return (
                      <button
                        key={notif.id}
                        onClick={() => handleClickNotificacion(notif)}
                        className={cn(
                          'w-full flex items-start gap-2.5 p-3 text-left hover:bg-muted/30 transition-colors relative',
                          !notif.leida && 'bg-primary/5',
                        )}
                      >
                        {/* Punto no leído */}
                        {!notif.leida && (
                          <span className="absolute left-1 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-primary" />
                        )}

                        {/* Icono */}
                        <div className={cn('h-7 w-7 rounded-lg flex items-center justify-center flex-shrink-0', color.bg, color.border, 'border')}>
                          <Icon className={cn('h-3.5 w-3.5', color.text)} />
                        </div>

                        {/* Contenido */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className={cn('text-xs font-medium truncate', !notif.leida && 'font-bold')}>
                              {notif.titulo}
                            </p>
                            <span className="text-[9px] text-muted-foreground/60 whitespace-nowrap">
                              {formatTiempo(notif.createdAt)}
                            </span>
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2">
                            {notif.mensaje}
                          </p>
                          {notif.link && (
                            <span className="text-[9px] text-primary flex items-center gap-0.5 mt-1">
                              Ver detalle
                              <ChevronRight className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
