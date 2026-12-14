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
//   ├ Toolbar: nueva actividad · importar Excel · importar imagen ·
//   │   PARTE DE AVANCE (v1.32.0) · paros · línea base · exportar.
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
  CalendarClock,
  RefreshCcw,
  TriangleAlert,
  Zap,
  Flag,
  FileDown,
  FileText,
  ClipboardCheck,
} from 'lucide-react'
import {
  calcularRedCPM,
  calcularAtrasoActividad,
  calcularCurvaS,
  calcularFisicoFinanciero,
  calcularExtensionPlazo,
  compararLineaBase,
  construirInformeAtrasos,
  calcularPronostico,
  construirAlertas,
  esGranularidadFiltro,
  type DatosActividad,
  type CertificacionPeriodo,
  type GranularidadFiltro,
  type InformeAtrasos,
  type InfoAtrasoActividad,
  type InfoLineaBase,
  type PlazoObjeto,
  type PronosticoCronograma,
  type AlertaCronograma,
} from '../../../../domain/cronograma-actividades'
import { hoyNegocio, isoSoloFecha, type ModalidadDiasPlazo } from '../../../../domain/cronograma'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../../components/ui/card'
import { Button } from '../../../../components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../../components/ui/select'
import { GlowBadge } from '../../ui-futurista'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../../../components/ui/dropdown-menu'
import { useModalidadDias } from '../../../hooks/use-modalidad-dias'
import { useVistaCronograma } from '../../../hooks/use-tipo-vista-cronograma'
import { useActividadesCronograma, type PlazoExtendidoInfo } from '../../../hooks/use-actividades-cronograma'
import { useParosTecnicos } from '../../../hooks/use-paros-tecnicos'
import { useLineaBase } from '../../../hooks/use-linea-base'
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
import { DialogoParosTecnicos } from './dialogo-paros-tecnicos'
import { DialogoLineaBase } from './dialogo-linea-base'
import { DialogoParteAvance } from './dialogo-parte-avance'
import { PronosticoAlertas } from './pronostico-alertas'
import { exportarCronogramaExcel, exportarCronogramaPDF } from './export-cronograma'

interface PanelCronogramaActividadesProps {
  objetoId: string
  /** Certificaciones del objeto (para el vínculo financiero). */
  certificaciones?: readonly CertificacionPeriodo[]
  /** Plazo del objeto según su cronograma de ejecución (v1.19.0):
   *  TODAS las fechas de las actividades quedan dentro de él —
   *  vínculo al 100 % (v1.28.2). */
  plazoObjeto?: PlazoObjeto
  /** v1.31.0: membrete del objeto para los informes exportados. */
  infoObjeto?: {
    nombre: string
    numeroContrato?: string | null
    constructorContratado: string
    obraNombre: string
  }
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
  infoObjeto,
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
    guardarAvance,
    importar,
    crearDependencia,
    eliminarDependencia,
  } = useActividadesCronograma(objetoId)

  // v1.31.0: paros técnicos del objeto (días que NO consumen plazo)
  // y línea base (plan congelado). El evento del hook de paros
  // mantiene sincronizadas la sección del plazo y este panel.
  const { paros, diasParo, guardar: guardarParos, mutando: mutandoParos } = useParosTecnicos(objetoId)
  const {
    vigente: baseVigente,
    congelar: congelarBase,
    eliminar: eliminarBase,
    mutando: mutandoBase,
  } = useLineaBase(objetoId)

  const [granularidad, setGranularidad] = useState<GranularidadFiltro>('mes')
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set())
  const [dialogoAct, setDialogoAct] = useState<{ abierto: boolean; actividad: DatosActividad | null }>(
    { abierto: false, actividad: null },
  )
  const [dlgExcel, setDlgExcel] = useState(false)
  const [dlgImagen, setDlgImagen] = useState(false)
  const [dlgParos, setDlgParos] = useState(false)
  const [dlgBase, setDlgBase] = useState(false)
  const [dlgAvance, setDlgAvance] = useState(false)
  const [verPronostico, setVerPronostico] = useState(false)

  const hoy = useMemo(() => hoyNegocio(), [])

  // Rango del plazo del objeto para textos/diálogos (ISO corto).
  const plazoRangoTexto = useMemo(() => {
    if (!plazoObjeto) return null
    const inicio = plazoObjeto.inicio ? isoSoloFecha(plazoObjeto.inicio) : null
    const fin = plazoObjeto.fin ? isoSoloFecha(plazoObjeto.fin) : null
    return inicio && fin ? `${inicio} → ${fin}` : null
  }, [plazoObjeto])

  // === Cálculo central (dominio puro, en runtime) ===
  // v1.31.0: los días de PARO TÉCNICO no consumen plazo — la red, los
  // atrasos, la curva y el físico-financiero se calculan saltándolos.
  const red = useMemo(
    () => calcularRedCPM(actividades, dependencias, modalidad, hoy, diasParo),
    [actividades, dependencias, modalidad, hoy, diasParo],
  )

  const infos = useMemo(() => {
    const out: Record<string, InfoAtrasoActividad> = {}
    for (const a of actividades) {
      out[a.id] = calcularAtrasoActividad(a, hoy, modalidad, red.nodos[a.id], diasParo)
    }
    return out
  }, [actividades, hoy, modalidad, red, diasParo])

  // v1.31.0: comparación del plan actual contra la línea base vigente.
  const comparacionBase: InfoLineaBase | null = useMemo(
    () =>
      baseVigente
        ? compararLineaBase(actividades, baseVigente.entradas, modalidad, red)
        : null,
    [actividades, baseVigente, modalidad, red],
  )

  // v1.31.0: curva S y físico-financiero con paros (para la vista y
  // para la exportación — misma entrada, mismo resultado).
  const curva = useMemo(
    () => calcularCurvaS(actividades, hoy, modalidad, granularidad, certificaciones, red, diasParo),
    [actividades, hoy, modalidad, granularidad, certificaciones, red, diasParo],
  )
  const fisicoFinanciero = useMemo(
    () => calcularFisicoFinanciero(actividades, certificaciones, hoy, modalidad, red, diasParo),
    [actividades, certificaciones, hoy, modalidad, red, diasParo],
  )

  const atrasadasTotal = useMemo(
    () => actividades.filter((a) => infos[a.id]?.atrasada).length,
    [actividades, infos],
  )

  // v1.33.0: PRONÓSTICO de terminación — el fin proyectado al ritmo
  // real de ejecución (mismas entradas que el resto del motor) — y
  // las ALERTAS proactivas que de él (y del estado) se derivan.
  const pronostico: PronosticoCronograma | null = useMemo(
    () =>
      actividades.length > 0
        ? calcularPronostico(actividades, red, hoy, modalidad, diasParo, plazoObjeto ?? null)
        : null,
    [actividades, red, hoy, modalidad, diasParo, plazoObjeto],
  )

  const alertas: readonly AlertaCronograma[] = useMemo(
    () =>
      actividades.length > 0
        ? construirAlertas({ actividades, infos, red, pronostico, comparacionBase })
        : [],
    [actividades, infos, red, pronostico, comparacionBase],
  )

  /** Alertas «que cuentan» (sin las informativas) para el badge. */
  const alertasActivas = useMemo(
    () => alertas.filter((a) => a.severidad !== 'info').length,
    [alertas],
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

  // v1.32.0: PARTE DE AVANCE — guardar el registro de la ejecución
  // real (el diálogo valida y arma los cambios; aquí se aplican y
  // se avisa del resultado, igual que el resto de mutaciones).
  const guardarParteAvance = useCallback(
    async (cambios: Parameters<typeof guardarAvance>[0], extenderPlazo?: boolean) => {
      try {
        const r = await guardarAvance(cambios, extenderPlazo)
        const terminadas = cambios.filter((c) => c.terminada === true).length
        toast.success(`Parte de avance guardado: ${r.actualizadas} ${r.actualizadas === 1 ? 'actividad actualizada' : 'actividades actualizadas'}`, {
          description:
            terminadas > 0
              ? `${terminadas} ${terminadas === 1 ? 'marcada terminada' : 'marcadas terminadas'}. Los atrasos y la curva S se recalculan al instante.`
              : 'Los atrasos y la curva S se recalculan al instante.',
        })
        if (r.plazoExtendido) {
          toast.success('Plazo del objeto extendido', {
            description: `Nuevo plazo de ejecución: ${r.plazoExtendido.fechaInicio} → ${r.plazoExtendido.fechaFin}`,
          })
          onPlazoCambiado?.()
        }
        return true
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Error al guardar el parte de avance')
        return false
      }
    },
    [guardarAvance, onPlazoCambiado],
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

  // v1.31.0: informe para exportar — el de las MARCADAS si hay, o el
  // del TOTAL de actividades (el documento de la reunión).
  const informeExportar = useMemo(() => {
    if (marcadas.size > 0) return informe ?? construirInformeAtrasos([])
    return construirInformeAtrasos(
      actividades.map((a) => ({ actividad: a, info: infos[a.id] })),
    )
  }, [marcadas, informe, actividades, infos])

  const exportar = useCallback(
    (formato: 'pdf' | 'excel') => {
      if (actividades.length === 0) {
        toast.error('No hay actividades que exportar')
        return
      }
      try {
        const datos = {
          objeto: infoObjeto ?? {
            nombre: 'Objeto de obra',
            numeroContrato: null,
            constructorContratado: '—',
            obraNombre: 'Obra',
          },
          plazo: plazoObjeto ?? { inicio: null, fin: null },
          modalidad,
          actividades,
          infos,
          red,
          informe: informeExportar,
          curva,
          fisicoFinanciero,
          paros,
          lineaBase: comparacionBase,
          baseVigenteFecha: baseVigente ? isoSoloFecha(baseVigente.createdAt) : null,
          avancePromedio: progresoPromedio,
          // v1.33.0: pronóstico y alertas al documento de la reunión.
          pronostico,
          alertas,
        }
        if (formato === 'pdf') exportarCronogramaPDF(datos)
        else exportarCronogramaExcel(datos)
        toast.success(
          formato === 'pdf'
            ? 'Informe PDF del cronograma generado'
            : 'Excel del cronograma generado',
          { description: 'Se descargó al almacenamiento del dispositivo.' },
        )
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Error al exportar')
      }
    },
    [
      actividades,
      infoObjeto,
      plazoObjeto,
      modalidad,
      infos,
      red,
      informeExportar,
      curva,
      fisicoFinanciero,
      paros,
      comparacionBase,
      baseVigente,
      progresoPromedio,
      pronostico,
      alertas,
    ],
  )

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
                    {diasParo.size > 0 ? (
                      <span title="Días de paro técnico: no consumen plazo">
                        <GlowBadge variant="default">{diasParo.size} d paro</GlowBadge>
                      </span>
                    ) : null}
                    {comparacionBase &&
                    (comparacionBase.corridas > 0 || comparacionBase.nuevas > 0 || comparacionBase.eliminadas > 0) ? (
                      <span title="Desvíos del plan contra la línea base congelada">
                        <GlowBadge variant="warning">base: {comparacionBase.corridas} corridas</GlowBadge>
                      </span>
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
            {/* v1.32.0: PARTE DE AVANCE — el registro semanal de la
                ejecución real (de una vez, todas las actividades). */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1 text-xs"
              onClick={() => setDlgAvance(true)}
              disabled={mutando || actividades.length === 0}
              title="Parte de avance: el % ejecutado, las fechas reales y las terminaciones, de una vez"
            >
              <ClipboardCheck className="size-3.5" aria-hidden />
              Parte de avance
              {atrasadasTotal > 0 ? (
                <span className="rounded-full bg-destructive/15 px-1.5 text-[0.625rem] font-medium tabular-nums text-destructive">
                  {atrasadasTotal}
                </span>
              ) : null}
            </Button>
            {/* v1.31.0: paros técnicos del objeto (días que no consumen plazo) */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1 text-xs"
              onClick={() => setDlgParos(true)}
              disabled={mutando || mutandoParos}
              title="Días de paro técnico: no consumen plazo (atraso honesto)"
            >
              <Zap className="size-3.5" aria-hidden />
              Paros
              {diasParo.size > 0 ? (
                <span className="rounded-full bg-primary/15 px-1.5 text-[0.625rem] font-medium tabular-nums text-primary">
                  {diasParo.size}d
                </span>
              ) : null}
            </Button>
            {/* v1.31.0: línea base (plan congelado) */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1 text-xs"
              onClick={() => setDlgBase(true)}
              disabled={mutando || mutandoBase}
              title="Línea base: plan congelado y desvíos del plan actual"
            >
              <Flag className="size-3.5" aria-hidden />
              Línea base
              {baseVigente ? (
                <span className="rounded-full bg-accent/15 px-1.5 text-[0.625rem] font-medium text-accent">✓</span>
              ) : null}
            </Button>
            {/* v1.33.0: PRONÓSTICO de terminación + alertas proactivas */}
            <Button
              type="button"
              variant={verPronostico ? 'default' : 'outline'}
              size="sm"
              className="h-7 gap-1 text-xs"
              onClick={() => setVerPronostico((v) => !v)}
              disabled={cargando || actividades.length === 0}
              title="Pronóstico: al ritmo real de ejecución, ¿cuándo termina el objeto?"
            >
              <CalendarClock className="size-3.5" aria-hidden />
              Pronóstico
              {alertasActivas > 0 ? (
                <span className="rounded-full bg-destructive/15 px-1.5 text-[0.625rem] font-medium tabular-nums text-destructive">
                  {alertasActivas}
                </span>
              ) : null}
            </Button>
            {/* v1.31.0: exportación del informe (PDF/Excel) */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 gap-1 text-xs"
                  disabled={cargando || actividades.length === 0}
                >
                  <FileDown className="size-3.5" aria-hidden />
                  Exportar
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => exportar('pdf')}>
                  <FileText className="mr-2 size-3.5" aria-hidden />
                  Informe PDF (reunión, membrete del objeto)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportar('excel')}>
                  <FileSpreadsheet className="mr-2 size-3.5" aria-hidden />
                  Excel (actividades, curva S, físico-financiero)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
              {/* v1.33.0: PRONÓSTICO Y ALERTAS — la proyección de la
                  terminación al ritmo real, con las alertas de lo que
                  hay que mirar hoy (se despliega con el botón). */}
              {verPronostico && pronostico ? (
                <PronosticoAlertas
                  pronostico={pronostico}
                  alertas={alertas}
                  spi={curva.spi}
                  onCerrar={() => setVerPronostico(false)}
                  onAbrirParte={() => setDlgAvance(true)}
                  onAbrirActividad={(id) => {
                    const a = actividades.find((x) => x.id === id)
                    if (a) setDialogoAct({ abierto: true, actividad: a })
                  }}
                />
              ) : null}

              {vista === 'gantt' ? (
                <VistaGantt
                  actividades={actividades}
                  dependencias={dependencias}
                  red={red}
                  infos={infos}
                  modalidad={modalidad}
                  granularidad={granularidad}
                  plazoObjeto={plazoObjeto}
                  paros={diasParo}
                  lineaBase={baseVigente ? baseVigente.entradas : null}
                  pronostico={pronostico}
                  onEditar={(a) => setDialogoAct({ abierto: true, actividad: a })}
                />
              ) : vista === 'fisico-financiero' ? (
                <VistaFisicoFinanciero
                  actividades={actividades}
                  red={red}
                  certificaciones={certificaciones}
                  modalidad={modalidad}
                  fisicoFinanciero={fisicoFinanciero}
                />
              ) : vista === 'curva-s' ? (
                <VistaCurvaS
                  actividades={actividades}
                  dependencias={dependencias}
                  red={red}
                  certificaciones={certificaciones}
                  modalidad={modalidad}
                  granularidad={granularidad}
                  curva={curva}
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
      {/* v1.32.0: parte de avance — el registro semanal de la
          ejecución real (todas las actividades vivas, de una vez). */}
      <DialogoParteAvance
        abierto={dlgAvance}
        actividades={actividades}
        infos={infos}
        plazo={plazoObjeto}
        ocupado={mutando}
        onCerrar={() => setDlgAvance(false)}
        onGuardar={(cambios, extenderPlazo) => guardarParteAvance(cambios, extenderPlazo)}
      />
      {/* v1.31.0: paros técnicos del objeto (días que no consumen plazo) */}
      <DialogoParosTecnicos
        abierto={dlgParos}
        paros={paros}
        ocupado={mutandoParos}
        onCerrar={() => setDlgParos(false)}
        onGuardar={guardarParos}
      />
      {/* v1.31.0: línea base del cronograma (plan congelado + desvíos) */}
      <DialogoLineaBase
        abierto={dlgBase}
        vigente={baseVigente}
        comparacion={comparacionBase}
        totalActividades={actividades.length}
        ocupado={mutandoBase}
        onCerrar={() => setDlgBase(false)}
        onCongelar={async (comentario) => {
          await congelarBase(comentario)
          toast.success('Línea base congelada', {
            description: 'El plan actual queda como referencia de comparación.',
          })
        }}
        onEliminar={async (id) => {
          await eliminarBase(id)
          toast.success('Línea base eliminada')
        }}
      />
    </motion.div>
  )
}
