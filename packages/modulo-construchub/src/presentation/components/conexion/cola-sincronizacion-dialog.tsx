// ===================================================================
// COMPONENTE: ColaSincronizacionDialog — cola de sincronización visible
// ===================================================================
// v1.43.0 — El botón de pendientes del encabezado abre este diálogo.
//
// Antes, una operación rechazada por el servidor (p. ej. una mutación
// sobre una obra ya eliminada, o un alta con datos que el servidor
// rechazó) quedaba estacionada en la cola para SIEMPRE: el contador
// la contaba («sincronización pendiente»), el toast decía «(1 fallida)»
// y no había NINGUNA forma de ver cuál era ni de descartarla.
//
// El diálogo lista TODAS las operaciones encoladas (pendientes y
// fallidas) con su descripción, módulo, intentos y el error exacto
// del servidor, y permite:
//   - Sincronizar ahora (push + pull inmediato)
//   - Reintentar una operación fallida concreta
//   - Descartar una operación concreta o todas las fallidas
//
// Funciona IGUAL en web (IndexedDB) y escritorio (outbox SQLite del
// motor Rust): la interfaz de offline-store es la misma en ambos.
// ===================================================================

'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  RefreshCw,
  Trash2,
  RotateCcw,
  Plus,
  Pencil,
  Trash,
  Inbox,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Button } from '../../../components/ui/button'
import { Badge } from '../../../components/ui/badge'
import { Separator } from '../../../components/ui/separator'
import {
  listarOperacionesPendientes,
  eliminarOperacion,
  reintentarOperacion,
  descartarOperacionesFallidas,
  type OperacionOffline,
} from '../../../lib/offline-store'
import { useOperacionesPendientes } from '../../hooks/use-sync-manager'
import { useConexionContext } from '../../contexts/conexion-context'
import { formatTiempoRelativo } from '../../../lib/format'
import { toast } from 'sonner'
import { cn } from '../../../lib/utils'

interface ColaSincronizacionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Dispara un ciclo de sincronización (push + pull) YA. */
  onSincronizar: () => void
  sincronizando: boolean
}

const configMetodo = {
  POST: { icono: Plus, color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20', etiqueta: 'Alta' },
  PATCH: { icono: Pencil, color: 'text-amber-500 bg-amber-500/10 border-amber-500/20', etiqueta: 'Edición' },
  DELETE: { icono: Trash, color: 'text-destructive bg-destructive/10 border-destructive/20', etiqueta: 'Borrado' },
} as const

export function ColaSincronizacionDialog({
  open,
  onOpenChange,
  onSincronizar,
  sincronizando,
}: ColaSincronizacionDialogProps) {
  const [ops, setOps] = useState<OperacionOffline[]>([])
  const [cargando, setCargando] = useState(false)
  const pendientes = useOperacionesPendientes()
  const { online, ultimoPing } = useConexionContext()

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      setOps(await listarOperacionesPendientes())
    } catch (e) {
      console.error('[cola-sync] Error al listar operaciones:', e)
    } finally {
      setCargando(false)
    }
  }, [])

  // Cargar al abrir y recargar cuando cambie el contador global
  // (una sincronización movió operaciones → refrescar la vista).
  useEffect(() => {
    if (open) void cargar()
  }, [open, pendientes, cargar])

  const fallidas = ops.filter((o) => o.status === 'error')
  const enEspera = ops.filter((o) => o.status !== 'error')

  const descartar = async (op: OperacionOffline) => {
    try {
      await eliminarOperacion(op.id)
      toast.success('Operación descartada', {
        description: `${op.descripcion} ya no se intentará sincronizar.`,
      })
      await cargar()
    } catch (e) {
      toast.error('No se pudo descartar la operación')
      console.error('[cola-sync] descartar:', e)
    }
  }

  const reintentar = async (op: OperacionOffline) => {
    try {
      await reintentarOperacion(op.id)
      toast.info('Operación reencolada', {
        description: `${op.descripcion} se enviará en la próxima sincronización.`,
      })
      await cargar()
    } catch (e) {
      toast.error('No se pudo reencolar la operación')
      console.error('[cola-sync] reintentar:', e)
    }
  }

  const descartarFallidas = async () => {
    const n = await descartarOperacionesFallidas()
    if (n > 0) {
      toast.success(`${n} operación(es) fallida(s) descartada(s)`)
    }
    await cargar()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw className={cn('h-4 w-4 text-primary', sincronizando && 'animate-spin')} />
            Cola de sincronización
          </DialogTitle>
          <DialogDescription>
            Operaciones guardadas en este equipo esperando llegar al
            servidor. {online
              ? `Última verificación: ${formatTiempoRelativo(ultimoPing ?? null)}.`
              : 'Sin conexión ahora: se enviarán al recuperarla.'}
          </DialogDescription>
        </DialogHeader>

        {/* Resumen + acciones */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="text-[10px] gap-1">
            <Inbox className="h-3 w-3" /> {enEspera.length} en espera
          </Badge>
          {fallidas.length > 0 && (
            <Badge variant="outline" className="text-[10px] gap-1 text-destructive border-destructive/30 bg-destructive/5">
              <AlertTriangle className="h-3 w-3" /> {fallidas.length} con error
            </Badge>
          )}
          <div className="flex-1" />
          <Button
            size="sm"
            className="h-8"
            onClick={onSincronizar}
            disabled={sincronizando || !online || ops.length === 0}
          >
            <RefreshCw className={cn('mr-1 h-3.5 w-3.5', sincronizando && 'animate-spin')} />
            {sincronizando ? 'Sincronizando…' : 'Sincronizar ahora'}
          </Button>
          {fallidas.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-destructive hover:text-destructive"
              onClick={() => void descartarFallidas()}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              Descartar fallidas
            </Button>
          )}
        </div>

        <Separator />

        {/* Lista de operaciones */}
        {cargando && ops.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Cargando cola…
          </div>
        ) : ops.length === 0 ? (
          <div className="py-10 flex flex-col items-center gap-2 text-muted-foreground">
            <CheckCircle2 className="h-8 w-8 text-emerald-500/60" />
            <p className="text-sm">No hay operaciones en cola.</p>
            <p className="text-xs text-muted-foreground/60">
              Todo lo que creaste o editó el equipo ya llegó al servidor.
            </p>
          </div>
        ) : (
          <div className="max-h-[45vh] overflow-y-auto pr-2">
            <div className="space-y-2">
              {ops.map((op) => {
                const config = configMetodo[op.method] ?? configMetodo.POST
                const Icono = config.icono
                const fallida = op.status === 'error'
                return (
                  <div
                    key={op.id}
                    className={cn(
                      'rounded-lg border px-3 py-2.5 transition-colors',
                      fallida
                        ? 'border-destructive/25 bg-destructive/5'
                        : 'border-border/60 hover:border-primary/30',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide',
                              config.color,
                            )}
                            title={op.method}
                          >
                            <Icono className="h-2.5 w-2.5" />
                            {config.etiqueta}
                          </span>
                          <p className="font-medium text-sm truncate" title={op.descripcion}>
                            {op.descripcion}
                          </p>
                        </div>
                        <p className="text-[11px] text-muted-foreground/80 mt-0.5 truncate">
                          {op.modulo} · {formatTiempoRelativo(new Date(op.createdAt))}
                          {op.attempts ? ` · ${op.attempts} intento(s)` : ''}
                        </p>
                        {/* Error exacto del servidor (solo fallidas) */}
                        {fallida && op.lastError && (
                          <p className="text-[11px] text-destructive mt-1.5 rounded bg-destructive/10 border border-destructive/20 px-2 py-1 break-words">
                            <AlertTriangle className="inline h-3 w-3 mr-1 -mt-0.5" />
                            {op.lastError}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        {fallida && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-primary hover:text-primary"
                            onClick={() => void reintentar(op)}
                            title="Reintentar ahora"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => void descartar(op)}
                          title="Descartar esta operación"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <p className="text-[10px] text-muted-foreground/60 leading-relaxed">
          Las operaciones «con error» fueron rechazadas por el servidor y no se
          reintentan solas: revísalas y reinténtalas o descártalas. Las que
          dependan de algo eliminado en el servidor (p. ej. una obra borrada)
          se descartan automáticamente.
        </p>
      </DialogContent>
    </Dialog>
  )
}
