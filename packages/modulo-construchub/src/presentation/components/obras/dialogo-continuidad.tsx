// ===================================================================
// COMPONENTE: DialogoContinuidad (v1.42.0)
// ===================================================================
// Diálogo para marcar un objeto de obra DE CONTINUIDAD a final de
// año y pasarlo al siguiente ejercicio.
//
// QUÉ PASA AL PASARLO (se explica en el propio diálogo):
//   - Se crea una COPIA "tal como está creado" en el ejercicio
//     destino: constructor, contrato, NIT, entidad inversionista,
//     valores financieros y cronograma planificado (actividades +
//     red CPM con el PLAN intacto).
//   - La copia nace con las ESTADÍSTICAS EN CERO: certificaciones,
//     vales, movimientos y avance de actividades no se copian —
//     quedan en el periodo que termina (en el objeto original).
//   - El original queda marcado «De continuidad → {año}».
//
// Si el ejercicio del año siguiente no existe todavía, se puede
// crear desde aquí mismo (botón «Crear ejercicio {año}»).
// ===================================================================

'use client'

import { useMemo, useState } from 'react'
import {
  Repeat,
  Loader2,
  CalendarRange,
  Info,
  ArrowRight,
  CircleDot,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Button } from '../../../components/ui/button'
import {
  useEjercicios,
  useCrearEjercicio,
} from '../../viewmodels/ejercicios.viewmodel'
import { useAuthViewModel } from '../../viewmodels/auth.viewmodel'
import { cn } from '../../../lib/utils'
import { toast } from 'sonner'

interface DialogoContinuidadProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Nombre del objeto que se va a pasar. */
  objetoNombre: string
  /** Año del ejercicio actual (donde vive el original). */
  anioActual: number
  /** Callback con el ejercicio destino elegido (id). */
  onConfirmar: (ejercicioDestinoId: string) => Promise<void>
  cargando?: boolean
}

export function DialogoContinuidad({
  open,
  onOpenChange,
  objetoNombre,
  anioActual,
  onConfirmar,
  cargando = false,
}: DialogoContinuidadProps) {
  const { sesion } = useAuthViewModel()
  const { data: ejercicios = [] } = useEjercicios()
  const crearEjercicio = useCrearEjercicio()
  const [destinoId, setDestinoId] = useState<string | null>(null)
  const [creandoEjercicio, setCreandoEjercicio] = useState(false)

  // Candidatos: ejercicios distintos del actual, NO cerrados. Se
  // preselecciona el año siguiente si existe.
  const candidatos = useMemo(
    () =>
      ejercicios
        .filter((e) => e.anio !== anioActual && !e.cerrado)
        .sort((a, b) => a.anio - b.anio),
    [ejercicios, anioActual],
  )

  const anioSiguiente = anioActual + 1
  const existeSiguiente = candidatos.some((e) => e.anio === anioSiguiente)
  const seleccionado =
    destinoId ?? candidatos.find((e) => e.anio === anioSiguiente)?.id ?? candidatos[0]?.id ?? null

  const puedeCrearEjercicio =
    sesion?.rol === 'DUEÑO' || sesion?.rol === 'ADMINISTRADOR'

  const handleCrearSiguiente = async () => {
    setCreandoEjercicio(true)
    try {
      const ejercicio = await crearEjercicio.mutateAsync({
        anio: anioSiguiente,
        nombre: `Ejercicio ${anioSiguiente}`,
      })
      toast.success(`Ejercicio ${anioSiguiente} creado (inactivo)`)
      setDestinoId((ejercicio as { id: string }).id)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Error al crear el ejercicio',
      )
    } finally {
      setCreandoEjercicio(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg glass-strong">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Repeat className="h-5 w-5 text-primary" />
            Pasar «{objetoNombre}» al siguiente ejercicio
          </DialogTitle>
          <DialogDescription>
            Marca el objeto <strong>de continuidad</strong> y crea su copia en
            el ejercicio destino. El original queda con las estadísticas del
            periodo que termina.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* === Qué se copia y qué no === */}
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2">
            <p className="text-xs font-semibold flex items-center gap-1.5 text-primary">
              <Info className="h-3.5 w-3.5" />
              Qué hará el pase
            </p>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              <li className="flex items-start gap-1.5">
                <ArrowRight className="h-3.5 w-3.5 mt-0.5 text-emerald-500 flex-shrink-0" />
                <span>
                  La copia se crea <strong className="text-foreground">tal como está</strong>:
                  constructor, contrato, valores financieros y cronograma
                  planificado (actividades y red CPM).
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <ArrowRight className="h-3.5 w-3.5 mt-0.5 text-emerald-500 flex-shrink-0" />
                <span>
                  Estadísticas <strong className="text-foreground">en cero</strong> a partir
                  del nuevo periodo: certificaciones, vales, movimientos y avance
                  de actividades NO se copian.
                </span>
              </li>
              <li className="flex items-start gap-1.5">
                <ArrowRight className="h-3.5 w-3.5 mt-0.5 text-emerald-500 flex-shrink-0" />
                <span>
                  Las estadísticas de <strong className="text-foreground">{anioActual}</strong>{' '}
                  se mantienen en {anioActual}, en el objeto original, marcado{' '}
                  «De continuidad».
                </span>
              </li>
            </ul>
          </div>

          {/* === Selector de ejercicio destino === */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <CalendarRange className="h-3.5 w-3.5" />
              Ejercicio destino
            </p>

            {candidatos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {candidatos.slice(0, 9).map((e) => {
                  const activo = seleccionado === e.id
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setDestinoId(e.id)}
                      className={cn(
                        'rounded-xl border px-3 py-2 text-center transition-all',
                        activo
                          ? 'border-primary bg-primary/10 shadow-sm'
                          : 'border-border hover:border-primary/40',
                      )}
                    >
                      <p className="font-display font-bold text-sm">{e.anio}</p>
                      <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
                        {e.anio === anioSiguiente && (
                          <CircleDot className="h-3 w-3 text-primary" />
                        )}
                        {e.activo ? 'Activo' : 'Inactivo'}
                      </p>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border p-4 text-center space-y-2">
                <p className="text-xs text-muted-foreground">
                  No hay ejercicios posteriores a {anioActual} todavía.
                </p>
                {puedeCrearEjercicio ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCrearSiguiente}
                    disabled={creandoEjercicio}
                  >
                    {creandoEjercicio ? (
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CalendarRange className="mr-2 h-3.5 w-3.5" />
                    )}
                    Crear ejercicio {anioSiguiente}
                  </Button>
                ) : (
                  <p className="text-[11px] text-muted-foreground/70">
                    Pida al Dueño/Administrador que cree el ejercicio{' '}
                    {anioSiguiente} (Configuración → Ejercicios) y vuelva a
                    intentarlo.
                  </p>
                )}
              </div>
            )}

            {candidatos.length > 0 && !existeSiguiente && (
              <p className="text-[11px] text-muted-foreground/80 flex items-center gap-1.5">
                <Info className="h-3 w-3 flex-shrink-0" />
                El año siguiente ({anioSiguiente}) aún no existe como
                ejercicio.
                {puedeCrearEjercicio
                  ? ' Puede crearlo antes de confirmar el pase.'
                  : ' Pida al Dueño/Administrador que lo cree.'}
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              setDestinoId(null)
              onOpenChange(false)
            }}
            disabled={cargando}
          >
            Cancelar
          </Button>
          <Button
            className="bg-gradient-to-r from-primary to-accent text-primary-foreground"
            disabled={!seleccionado || cargando}
            onClick={async () => {
              if (!seleccionado) return
              await onConfirmar(seleccionado)
              setDestinoId(null)
            }}
          >
            {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <Repeat className="mr-2 h-4 w-4" />
            Pasar al ejercicio{' '}
            {seleccionado
              ? candidatos.find((e) => e.id === seleccionado)?.anio ?? ''
              : ''}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
