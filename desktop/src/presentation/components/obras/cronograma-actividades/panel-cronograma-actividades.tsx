'use client'

// ===================================================================
// PANEL: Cronograma de actividades constructivas (v1.28.0)
// ===================================================================
// El contenedor del NUEVO cronograma por actividades del OBJETO de
// obra (no toca el plazo por objeto de v1.19.0, que sigue intacto
// arriba en el detalle). Composición:
//
//   ┌ Cabecera: selector de TIPO de cronograma (Gantt ·
//   │ físico-financiero · curva S · red CPM) + filtro de
//   │ granularidad (días/semanas/meses) + resumen.
//   ├ Toolbar: nueva actividad · importar Excel · importar imagen.
//   ├ VISTA activa (según el selector, persistido en localStorage
//   │ igual que la modalidad de días).
//   ├ INFORME DE ATRASOS (cuando hay actividades marcadas: el
//   │ sistema detecta las atrasadas y las explica en días/semanas/
//   │ meses, con ruta crítica y copia al portapapeles).
//   └ TABLA de actividades (marcado, edición, borrado).
//
// Todo el cálculo (CPM, atrasos, curva, físico-financiero) ocurre
// en el DOMINIO puro, en runtime — la BD solo guarda plan y real.
// Compartido web + desktop (apiFetch + primitivas compartidas).
// ===================================================================

import { useCallback, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Plus,
  FileSpreadsheet,
  ImagePlus,
  Loader2,
  CalendarRange,
  RefreshCcw,
  TriangleAlert,
} from 'lucide-react'
import {
  calcularRedCPM,
  calcularAtrasoActividad,
  calcularExtensionPlazo,
  construirInformeAtrasos,
  esGranularidadFiltro,
  type DatosActividad,
  type CertificacionPeriodo,
  type GranularidadFiltro,
  type InformeAtrasos,
  type InfoAtrasoActividad,
  type PlazoObjeto,
} from '@/domain/cronograma-actividades'
import { hoyNegocio, isoSoloFecha, type ModalidadDiasPlazo } from '@/domain/cronograma'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { GlowBadge } from '@/presentation/components/ui-futurista'
import { useModalidadDias } from '@/presentation/hooks/use-modalidad-dias'
import { useVistaCronograma } from '@/presentation/hooks/use-tipo-vista-cronograma'
import { useActividadesCronograma, type PlazoExtendidoInfo } from '@/presentation/hooks/use-actividades-cronograma'
import { toast } from 'sonner'
import { SelectorVistaCronograma } from './selector-vista-cronograma'
import { VistaGantt } from './vista-gantt'
import { VistaCurvaS } from './vista-curva-s'
import { VistaFisicoFinanciero } from './vista-fisico-financiero'
import { VistaRedCPM } from './vista-cpm'
import { TablaActividades } from './tabla-actividades'
import { InformeAtrasosPanel } from './informe-atrasos'
import { DialogoActividad } from './dialogo-actividad'
import { DialogoImportarExcel } from './dialogo-importar-excel'
import { DialogoImportarImagen } from './dialogo-importar-imagen'

interface PanelCronogramaActividadesProps {
  objetoId: string
  /** Certificaciones del objeto (para el vínculo financiero). */
  certificaciones?: readonly CertificacionPeriodo[]
  /** Plazo del objeto según su cronograma de ejecución (v1.19.0):
   *  TODAS las fechas de las actividades quedan dentro de él —
   *  vínculo al 100 % (v1.28.2). */
  plazoObjeto?: PlazoObjeto
  /** v1.29.0: el padre (detalle del objeto) actualiza el plazo del
   *  objeto en el cronograma de ejecución y refresca sus datos. Se
   *  usa para extender el plazo a las actividades YA guardadas que
   *  quedaron fuera (p. ej. si el plazo se editó y se estrechó). */
  onActualizarPlazo?: (inicio: string, fin: string) => Promise<void>
  /** v1.29.0: el servidor ensanchó el plazo del objeto dentro de una
   *  creación/edición/importación de actividades; el padre refresca
   *  los datos del objeto para que el nuevo plazo viaje de vuelta. */
  onPlazoCambiado?: () => void
}

export function PanelCronogramaActividades({
  objetoId,
  certificaciones = [],
  plazoObjeto,
  onActualizarPlazo,
  onPlazoCambiado,
}: PanelCronogramaActividadesProps) {
  const { modalidad } = useModalidadDias()
  const { vista } = useVistaCronograma()
  const {
    actividades,
    dependencias,
    cargando,
    error,
    mutando,
    recargar,
    crear,
    actualizar,
    eliminar,
    importar,
    crearDependencia,
    eliminarDependencia,
  } = useActividadesCronograma(objetoId)

  const [granularidad, setGranularidad] = useState<GranularidadFiltro>('mes')
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set())
  const [dialogoAct, setDialogoAct] = useState<{ abierto: boolean; actividad: DatosActividad | null }>(
    { abierto: false, actividad: null },
  )
  const [dlgExcel, setDlgExcel] = useState(false)
  const [dlgImagen, setDlgImagen] = useState(false)

  const hoy = useMemo(() => hoyNegocio(), [])

  // Rango del plazo del objeto para textos/diálogos (ISO corto).
  const plazoRangoTexto = useMemo(() => {
    if (!plazoObjeto) return null
    const inicio = plazoObjeto.inicio ? isoSoloFecha(plazoObjeto.inicio) : null
    const fin = plazoObjeto.fin ? isoSoloFecha(plazoObjeto.fin) : null
    return inicio && fin ? `${inicio} → ${fin}` : null
  }, [plazoObjeto])

  // === Cálculo central (dominio puro, en runtime) ===
  const red = useMemo(
    () => calcularRedCPM(actividades, dependencias, modalidad, hoy),
    [actividades, dependencias, modalidad, hoy],
  )

  const infos = useMemo(() => {
    const out: Record<string, InfoAtrasoActividad> = {}
    for (const a of actividades) {
      out[a.id] = calcularAtrasoActividad(a, hoy, modalidad, red.nodos[a.id])
    }
    return out
  }, [actividades, hoy, modalidad, red])

  const atrasadasTotal = useMemo(
    () => actividades.filter((a) => infos[a.id]?.atrasada).length,
    [actividades, infos],
  )

  const informe: InformeAtrasos | null = useMemo(() => {
    if (marcadas.size === 0) return null
    const sel = actividades
      .filter((a) => marcadas.has(a.id))
      .map((a) => ({ actividad: a, info: infos[a.id] }))
    return construirInformeAtrasos(sel)
  }, [marcadas, actividades, infos])

  // === Acciones ===
  const alternarMarca = useCallback((id: string) => {
    setMarcadas((prev) => {
      const nueva = new Set(prev)
      if (nueva.has(id)) nueva.delete(id)
      else nueva.add(id)
      return nueva
    })
  }, [])

  const marcarAtrasadas = useCallback(() => {
    setMarcadas(new Set(actividades.filter((a) => infos[a.id]?.atrasada).map((a) => a.id)))
  }, [actividades, infos])

  const guardarActividad = useCallback(
    async (datos: {
      id: string | null
      entrada: Parameters<typeof crear>[0]
      dependenciasNuevas: { predecesoraId: string; tipo: 'FS' | 'SS' | 'FF' | 'SF'; lagDias: number }[]
      dependenciasFuera: { predecesoraId: string; sucesoraId: string }[]
    }) => {
      try {
        let actividadId = datos.id
        let plazoExtendido: PlazoExtendidoInfo | null = null
        if (actividadId === null) {
          const r = await crear(datos.entrada)
          actividadId = r.id
          plazoExtendido = r.plazoExtendido
        } else {
          plazoExtendido = await actualizar(actividadId, datos.entrada)
        }
        // Depender de la actividad recién creada/actualizada.
        for (const dep of datos.dependenciasNuevas) {
          if (actividadId === null || dep.predecesoraId === actividadId) continue
          try {
            await crearDependencia({
              predecesoraId: dep.predecesoraId,
              sucesoraId: actividadId,
              tipo: dep.tipo,
              lagDias: dep.lagDias,
            })
          } catch {
            toast.error('Una dependencia no se pudo guardar (¿cerraría un ciclo?)')
          }
        }
        for (const dep of datos.dependenciasFuera) {
          await eliminarDependencia(dep.predecesoraId, dep.sucesoraId)
        }
        setDialogoAct({ abierto: false, actividad: null })
        toast.success(
          datos.id === null ? 'Actividad creada' : 'Actividad actualizada',
        )
        // v1.29.0: el servidor ensanchó el plazo del objeto para
        // cubrir las fechas de esta actividad: avisar y refrescar.
        if (plazoExtendido) {
          toast.success('Plazo del objeto extendido', {
            description: `Nuevo plazo de ejecución: ${plazoExtendido.fechaInicio} → ${plazoExtendido.fechaFin}`,
          })
          onPlazoCambiado?.()
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Error al guardar la actividad')
      }
    },
    [crear, actualizar, crearDependencia, eliminarDependencia, onPlazoCambiado],
  )

  const eliminarActividad = useCallback(
    async (actividad: DatosActividad) => {
      try {
        await eliminar(actividad.id)
        setMarcadas((prev) => {
          const nueva = new Set(prev)
          nueva.delete(actividad.id)
          return nueva
        })
        toast.success(`«${actividad.nombre}» eliminada`)
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Error al eliminar')
      }
    },
    [eliminar],
  )

  const importarFilas = useCallback(
    async (
      filas: Parameters<typeof importar>[0],
      origen: 'EXCEL' | 'IMAGEN' | 'MANUAL',
      nombreArchivo: string | null,
      extenderPlazo?: boolean,
    ) => {
      try {
        const r = await importar(filas, origen, nombreArchivo, extenderPlazo)
        toast.success(`${r.importadas} actividades importadas al cronograma`)
        // v1.29.0: el plazo del objeto se ensanchó al rango del
        // cronograma importado: avisar y refrescar.
        if (r.plazoExtendido) {
          toast.success('Plazo del objeto extendido', {
            description: `Nuevo plazo de ejecución: ${r.plazoExtendido.fechaInicio} → ${r.plazoExtendido.fechaFin}`,
          })
          onPlazoCambiado?.()
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Error al importar')
      }
    },
    [importar, onPlazoCambiado],
  )

  // v1.29.0: actividades YA guardadas cuyas fechas quedaron fuera
  // del plazo actual (p. ej. el plazo se editó y se estrechó): el
  // vínculo al 100 % se restaura extendiendo el plazo desde aquí.
  const extensionPendiente = useMemo(
    () =>
      actividades.length > 0 && plazoObjeto
        ? calcularExtensionPlazo(actividades, plazoObjeto)
        : null,
    [actividades, plazoObjeto],
  )

  const aplicarExtension = useCallback(
    async (inicio: string, fin: string) => {
      if (!onActualizarPlazo) return
      try {
        await onActualizarPlazo(inicio, fin)
        toast.success('Plazo del objeto extendido', {
          description: `Nuevo plazo de ejecución: ${inicio} → ${fin}`,
        })
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Error al extender el plazo')
      }
    },
    [onActualizarPlazo],
  )

  const progresoPromedio = useMemo(() => {
    if (actividades.length === 0) return null
    return Math.round(actividades.reduce((s, a) => s + a.progreso, 0) / actividades.length)
  }, [actividades])

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarRange className="size-4 text-primary" />
                Cronograma de actividades
              </CardTitle>
              <CardDescription className="mt-1 max-w-xl text-xs leading-snug">
                El plazo del objeto desglosado en actividades constructivas: plan, avance real,
                dependencias y financiamiento. Los atrasos y la ruta crítica se calculan solos.
                {plazoRangoTexto
                  ? ` Las fechas de las actividades quedan dentro del plazo del objeto (${plazoRangoTexto}) — vínculo al 100 % con su cronograma de ejecución; si un cronograma más largo lo necesita, el plazo se extiende desde aquí.`
                  : ' El objeto no tiene plazo definido: fije las fechas de su cronograma de ejecución para acotar las actividades.'}
              </CardDescription>
            </div>
            <div className="flex flex-col items-stretch gap-2 sm:items-end">
              {/* items-start: la columna del selector de tipo lleva un pie de
                  descripción que la hace más alta; alineando por ARRIBA las
                  etiquetas y ambos selects quedan parejos, uno al lado del
                  otro (fix v1.28.1). */}
              <div className="flex flex-wrap items-start gap-2">
                <SelectorVistaCronograma className="w-44" />
                <div className="flex flex-col gap-1.5">
                  <label
                    className="text-xs font-medium text-muted-foreground"
                     
                  >
                    Filtro temporal
                  </label>
                  <Select
                    value={granularidad}
                    onValueChange={(v) => {
                      if (esGranularidadFiltro(v)) setGranularidad(v)
                    }}
                  >
                    <SelectTrigger className="h-8 w-28 text-xs" aria-label="Filtro temporal">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dia" className="text-xs">Días</SelectItem>
                      <SelectItem value="semana" className="text-xs">Semanas</SelectItem>
                      <SelectItem value="mes" className="text-xs">Meses</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {/* Resumen rápido */}
              <div className="flex flex-wrap items-center gap-1.5">
                {cargando ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" /> cargando…
                  </span>
                ) : (
                  <>
                    <GlowBadge variant="default">
                      {actividades.length} act.
                    </GlowBadge>
                    {red.rutaCritica.length > 0 ? (
                      <GlowBadge variant="danger">{red.rutaCritica.length} críticas</GlowBadge>
                    ) : null}
                    {atrasadasTotal > 0 ? (
                      <GlowBadge variant="warning">{atrasadasTotal} atrasadas</GlowBadge>
                    ) : null}
                    {progresoPromedio !== null ? (
                      <GlowBadge variant="info">avance {progresoPromedio}%</GlowBadge>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setDialogoAct({ abierto: true, actividad: null })}
              disabled={mutando}
            >
              <Plus className="mr-1 size-3.5" />
              Nueva actividad
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setDlgExcel(true)}
              disabled={mutando}
            >
              <FileSpreadsheet className="mr-1 size-3.5" />
              Importar Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setDlgImagen(true)}
              disabled={mutando}
            >
              <ImagePlus className="mr-1 size-3.5" />
              Importar imagen
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="size-7 p-0"
              onClick={() => void recargar()}
              aria-label="Recargar actividades"
              disabled={mutando}
            >
              <RefreshCcw className="size-3.5" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-3">
          {error ? (
            <div className="flex items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
              <span>{error}</span>
              <Button type="button" variant="outline" size="sm" className="h-6 text-xs" onClick={() => void recargar()}>
                Reintentar
              </Button>
            </div>
          ) : null}

          {/* v1.29.0: actividades guardadas fuera del plazo actual
              (el plazo se editó y quedó más corto): ofrecer la
              extensión desde aquí para restaurar el vínculo. */}
          {extensionPendiente && onActualizarPlazo && actividades.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-yellow-500/40 bg-yellow-500/10 p-2 text-xs text-yellow-600 dark:text-yellow-400">
              <span className="inline-flex items-start gap-1.5">
                <TriangleAlert className="mt-0.5 size-3.5 flex-shrink-0" aria-hidden />
                <span>
                  Hay actividades con fechas fuera del plazo actual ({extensionPendiente.rangoActual}).
                  Extienda el plazo del objeto para restaurar el vínculo al 100&nbsp;%.
                </span>
              </span>
              <Button
                type="button"
                size="sm"
                className="h-7 gap-1 text-xs"
                disabled={mutando}
                onClick={() =>
                  void aplicarExtension(
                    isoSoloFecha(extensionPendiente.nuevoInicio),
                    isoSoloFecha(extensionPendiente.nuevoFin),
                  )
                }
              >
                <CalendarRange className="size-3.5" aria-hidden />
                Extender el plazo ({extensionPendiente.rangoPropuesto})
              </Button>
            </div>
          ) : null}

          {/* === VISTA ACTIVA === */}
          {cargando ? (
            <div className="flex h-48 items-center justify-center rounded-lg border border-dashed">
              <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Cargando cronograma…
              </span>
            </div>
          ) : actividades.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center">
              <p className="text-sm font-medium">Este objeto aún no tiene actividades</p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-snug text-muted-foreground">
                Cree la primera actividad, o importe un cronograma ya elaborado desde Excel o desde
                una imagen. Luego elija el tipo de cronograma (Gantt, físico-financiero, curva S o
                red CPM) y marque actividades para el informe de atrasos.
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                <Button size="sm" className="h-7 text-xs" onClick={() => setDialogoAct({ abierto: true, actividad: null })}>
                  <Plus className="mr-1 size-3.5" /> Nueva actividad
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setDlgExcel(true)}>
                  <FileSpreadsheet className="mr-1 size-3.5" /> Excel
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setDlgImagen(true)}>
                  <ImagePlus className="mr-1 size-3.5" /> Imagen
                </Button>
              </div>
            </div>
          ) : (
            <>
              {vista === 'gantt' ? (
                <VistaGantt
                  actividades={actividades}
                  dependencias={dependencias}
                  red={red}
                  infos={infos}
                  modalidad={modalidad}
                  granularidad={granularidad}
                  plazoObjeto={plazoObjeto}
                  onEditar={(a) => setDialogoAct({ abierto: true, actividad: a })}
                />
              ) : vista === 'fisico-financiero' ? (
                <VistaFisicoFinanciero
                  actividades={actividades}
                  red={red}
                  certificaciones={certificaciones}
                  modalidad={modalidad}
                />
              ) : vista === 'curva-s' ? (
                <VistaCurvaS
                  actividades={actividades}
                  dependencias={dependencias}
                  red={red}
                  certificaciones={certificaciones}
                  modalidad={modalidad}
                  granularidad={granularidad}
                />
              ) : (
                <VistaRedCPM
                  actividades={actividades}
                  red={red}
                  infos={infos}
                  onEditar={(a) => setDialogoAct({ abierto: true, actividad: a })}
                />
              )}

              {/* === INFORME DE ATRASOS (actividades marcadas) === */}
              {informe ? (
                <InformeAtrasosPanel
                  informe={informe}
                  onDesmarcar={alternarMarca}
                  onLimpiar={() => setMarcadas(new Set())}
                />
              ) : null}

              {/* === TABLA (marcado + edición) === */}
              <TablaActividades
                actividades={actividades}
                infos={infos}
                nodos={red.nodos}
                marcadas={marcadas}
                onAlternarMarca={alternarMarca}
                onMarcarAtrasadas={marcarAtrasadas}
                onEditar={(a) => setDialogoAct({ abierto: true, actividad: a })}
                onEliminar={eliminarActividad}
                ocupado={mutando}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* === Diálogos === */}
      <DialogoActividad
        abierto={dialogoAct.abierto}
        actividad={dialogoAct.actividad}
        actividades={actividades}
        dependencias={dependencias}
        plazo={plazoObjeto}
        ocupado={mutando}
        onCerrar={() => setDialogoAct({ abierto: false, actividad: null })}
        onGuardar={(datos) => {
          void guardarActividad(datos)
        }}
      />
      <DialogoImportarExcel
        abierto={dlgExcel}
        ocupado={mutando}
        modalidad={modalidad}
        plazoObjeto={plazoObjeto}
        onCerrar={() => setDlgExcel(false)}
        onImportar={(filas, origen, nombre, extenderPlazo) =>
          importarFilas(filas, origen, nombre, extenderPlazo)
        }
      />
      <DialogoImportarImagen
        abierto={dlgImagen}
        ocupado={mutando}
        modalidad={modalidad}
        plazoObjeto={plazoObjeto}
        onCerrar={() => setDlgImagen(false)}
        onImportar={(filas, origen, nombre, extenderPlazo) =>
          importarFilas(filas, origen, nombre, extenderPlazo)
        }
      />
    </motion.div>
  )
}
