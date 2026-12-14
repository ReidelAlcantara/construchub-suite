'use client'

// ===================================================================
// DIÁLOGO: Importar cronograma desde EXCEL (v1.28.0 · v1.30.0)
// ===================================================================
// Asistente de importación de cronogramas ya elaborados (Excel /
// CSV / cualquier hoja que SheetJS lea). v1.30.0 — IMPORTADOR
// INTELIGENTE (todo en el cliente; el servidor solo recibe filas
// ya normalizadas):
//   1. Se leen TODAS las hojas y se puntúa cuál parece un
//      cronograma (cabeceras, fechas, filas, nombre de la hoja).
//      La mejor se elige sola; el usuario puede cambiarla.
//   2. La fila de cabecera se BUSCA aunque haya filas de título
//      encima («CRONOGRAMA DE…») o la cabecera venga partida en
//      dos filas («Fecha» / «inicio»).
//   3. Las columnas se detectan combinando el texto de la cabecera
//      (sinónimos es/en con tolerancia a errores) con el CONTENIDO
//      de las celdas, y se pueden reasignar a mano (el análisis se
//      recalcula entero al hacerlo).
//   4. Se detecta el formato físico-financiero por MESES (Ene-26…),
//      el orden día/mes de las fechas del archivo, filas de
//      totales/encabezados de grupo (omitibles) y se completan
//      fechas a partir de duraciones (y viceversa).
//   5. Vista previa con notas de lo detectado → PUT masivo.
// ===================================================================

import { useMemo, useRef, useState } from 'react'
import {
  FileSpreadsheet,
  Loader2,
  Upload,
  TriangleAlert,
  CalendarRange,
  UnfoldVertical,
  Sparkles,
  BadgeCheck,
  ListFilter,
} from 'lucide-react'
import {
  parsearFilasTexto,
  calcularExtensionPlazo,
  validarActividadEnPlazo,
  type FilaImportada,
  type PlazoObjeto,
} from '../../../../domain/cronograma-actividades'
import {
  analizarHoja,
  puntuarHojas,
  type CampoColumna,
  type CandidatoHoja,
} from '../../../../domain/importacion-inteligente'
import type { ModalidadDiasPlazo } from '../../../../domain/cronograma'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../../components/ui/dialog'
import { Button } from '../../../../components/ui/button'
import { Separator } from '../../../../components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../../components/ui/select'
import { cn } from '../../../../lib/utils'

interface DialogoImportarExcelProps {
  abierto: boolean
  onCerrar: () => void
  ocupado?: boolean
  /** Modalidad de días del negocio: para calcular fechas a partir
   *  de duraciones al completar filas (v1.30.0). */
  modalidad: ModalidadDiasPlazo
  /** Plazo del objeto (cronograma de ejecución): las filas con
   *  fechas fuera de él se marcan y el servidor las descarta
   *  (vínculo al 100 %, v1.28.2) — o se extiende el plazo del
   *  objeto al rango importado si el usuario lo pide (v1.29.0). */
  plazoObjeto?: PlazoObjeto
  /** Devuelve las filas validadas para el PUT masivo; el último
   *  argumento pide al servidor ENSANCHAR el plazo del objeto
   *  (v1.29.0). */
  onImportar: (
    filas: FilaImportada[],
    origen: 'EXCEL' | 'MANUAL',
    nombreArchivo: string | null,
    extenderPlazo: boolean,
  ) => Promise<void>
}

const CAMPOS: { clave: CampoColumna; etiqueta: string }[] = [
  { clave: 'codigo', etiqueta: 'Código' },
  { clave: 'nombre', etiqueta: 'Actividad (nombre) *' },
  { clave: 'inicio', etiqueta: 'Inicio' },
  { clave: 'fin', etiqueta: 'Fin' },
  { clave: 'duracion', etiqueta: 'Duración' },
  { clave: 'costo', etiqueta: 'Costo CUP' },
  { clave: 'responsable', etiqueta: 'Responsable' },
  { clave: 'progreso', etiqueta: 'Avance %' },
]

interface LibroCargado {
  nombreArchivo: string
  hojas: { nombre: string; matriz: unknown[][] }[]
  candidatos: CandidatoHoja[]
}

export function DialogoImportarExcel({
  abierto,
  onCerrar,
  ocupado = false,
  modalidad,
  plazoObjeto,
  onImportar,
}: DialogoImportarExcelProps) {
  const [libro, setLibro] = useState<LibroCargado | null>(null)
  const [hojaActiva, setHojaActiva] = useState<string | null>(null)
  // Reasignaciones manuales de columnas (v1.30.0): campo → índice.
  const [ajustes, setAjustes] = useState<Partial<Record<CampoColumna, number | null>>>({})
  const [omitirResumen, setOmitirResumen] = useState(true)
  const [textoPegado, setTextoPegado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [procesando, setProcesando] = useState(false)
  // v1.29.0: extender el plazo del objeto al rango del cronograma
  // importado (en vez de descartar las filas fuera de él).
  const [extender, setExtender] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Análisis inteligente de la hoja activa (se recalcula con cada
  // ajuste manual del usuario — analizarHoja es puro y rápido).
  const analisis = useMemo(() => {
    if (!libro || !hojaActiva || textoPegado !== null) return null
    const hoja = libro.hojas.find((h) => h.nombre === hojaActiva)
    if (!hoja) return null
    return analizarHoja(hoja.matriz, modalidad, { ajustes, omitirResumen })
  }, [libro, hojaActiva, ajustes, omitirResumen, modalidad, textoPegado])

  const filasPegadas = useMemo(
    () => (textoPegado !== null && textoPegado.trim() ? parsearFilasTexto(textoPegado, modalidad) : []),
    [textoPegado, modalidad],
  )

  const filas = textoPegado !== null ? filasPegadas : (analisis?.filas ?? [])

  // Filas con fechas FUERA del plazo del objeto (vínculo al 100 %
  // con el cronograma de ejecución — v1.28.2): se marcan aquí y el
  // servidor las descarta con su advertencia.
  const fueraPlazo = useMemo(() => {
    if (!plazoObjeto) return new Set<number>()
    const ids = new Set<number>()
    filas.forEach((f, i) => {
      if (!f.fechaInicio && !f.fechaFin) return
      const v = validarActividadEnPlazo(f, plazoObjeto)
      if (!v.ok) ids.add(i)
    })
    return ids
  }, [filas, plazoObjeto])
  const textoPlazo = useMemo(() => {
    if (!plazoObjeto) return null
    const v = validarActividadEnPlazo({}, plazoObjeto)
    return v.rangoTexto
  }, [plazoObjeto])

  // v1.29.0: propuesta de ENSANCHAR el plazo del objeto para cubrir
  // las fechas de las filas válidas (null si todas caen dentro).
  const extension = useMemo(
    () =>
      plazoObjeto
        ? calcularExtensionPlazo(filas.filter((f) => f.nombre.trim() !== ''), plazoObjeto)
        : null,
    [filas, plazoObjeto],
  )

  const validas = filas.filter((f) => f.nombre.trim() !== '')
  const conAdvertencia = filas.filter((f) => f.advertencia)

  const reiniciar = () => {
    setLibro(null)
    setHojaActiva(null)
    setAjustes({})
    setOmitirResumen(true)
    setTextoPegado(null)
    setError(null)
    setExtender(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  const cargarArchivo = async (archivo: File) => {
    setError(null)
    setProcesando(true)
    try {
      const XLSX = await import('xlsx')
      const buffer = await archivo.arrayBuffer()
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true })
      if (wb.SheetNames.length === 0) throw new Error('El archivo no tiene hojas')
      const hojas = wb.SheetNames.map((nombre) => ({
        nombre,
        matriz: XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[nombre], {
          header: 1,
          raw: true,
          defval: null,
        }) as unknown[][],
      }))
      const candidatos = puntuarHojas(hojas)
      const mejor = candidatos[0]
      if (!mejor || mejor.puntaje <= 0) {
        throw new Error('Ninguna hoja parece contener un cronograma (todas vacías)')
      }
      setLibro({ nombreArchivo: archivo.name, hojas, candidatos })
      setHojaActiva(mejor.nombre)
      setAjustes({})
      setTextoPegado(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo leer el archivo')
      reiniciar()
    } finally {
      setProcesando(false)
    }
  }

  const reasignar = (clave: CampoColumna, indice: number | null) => {
    setAjustes((prev) => ({ ...prev, [clave]: indice }))
  }

  /** Índice actual de un campo: ajuste manual > detección automática. */
  const indiceCampo = (clave: CampoColumna): number | null => {
    if (!analisis) return null
    const aj = ajustes[clave]
    if (aj !== undefined) return aj
    return (analisis.mapa as unknown as Record<string, number | null>)[clave] ?? null
  }

  const candidatoActivo = libro?.candidatos.find((c) => c.nombre === hojaActiva)

  const ETIQUETA_CONFIANZA: Record<string, { texto: string; clase: string }> = {
    alta: { texto: 'detección alta', clase: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
    media: { texto: 'detección media', clase: 'border-yellow-500/40 bg-yellow-500/10 text-yellow-600 dark:text-yellow-400' },
    baja: { texto: 'detección baja', clase: 'border-destructive/40 bg-destructive/10 text-destructive' },
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(a) => {
        if (!a) {
          reiniciar()
          onCerrar()
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="size-4 text-accent" />
            Importar cronograma desde Excel
          </DialogTitle>
          <DialogDescription>
            Suba la hoja del cronograma (Excel o CSV). El importador elige la hoja, encuentra la
            cabecera aunque haya títulos encima, detecta las columnas por su texto y su contenido,
            reconoce el formato por meses y completa lo que falta. Usted siempre puede reasignar
            columnas y revisar la vista previa.
          </DialogDescription>
        </DialogHeader>

        {/* Paso 1: archivo */}
        <div className="flex flex-col gap-2">
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv,.ods"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void cargarArchivo(f)
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={() => inputRef.current?.click()} disabled={procesando || ocupado}>
              {procesando ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Upload className="mr-1.5 size-3.5" />}
              {libro ? 'Cambiar archivo' : 'Elegir archivo'}
            </Button>
            {libro ? (
              <span className="truncate text-xs text-muted-foreground">{libro.nombreArchivo}</span>
            ) : null}
          </div>

          {error ? (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}

          {/* Paso 2: hoja del libro + notas de detección */}
          {libro && hojaActiva ? (
            <div className="flex flex-col gap-2">
              {libro.hojas.length > 1 ? (
                <div className="flex flex-col gap-1">
                  <span className="text-[0.6875rem] text-muted-foreground">
                    Hoja del libro (elegida automáticamente por su contenido)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select value={hojaActiva} onValueChange={(v) => { setHojaActiva(v); setAjustes({}) }}>
                      <SelectTrigger className="h-7 w-56 text-[0.6875rem]" aria-label="Hoja del libro">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-56">
                        {libro.candidatos.map((c) => (
                          <SelectItem key={c.nombre} value={c.nombre} className="text-xs">
                            {c.nombre} · {c.puntaje}/100
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {candidatoActivo ? (
                      <span className="text-[0.625rem] text-muted-foreground">
                        {candidatoActivo.motivo}
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {analisis ? (
                <div className="flex flex-col gap-1.5 rounded-md border bg-muted/20 p-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.625rem] font-medium',
                        (ETIQUETA_CONFIANZA[analisis.confianza] ?? ETIQUETA_CONFIANZA.baja!).clase,
                      )}
                    >
                      <Sparkles className="size-3" aria-hidden />
                      {(ETIQUETA_CONFIANZA[analisis.confianza] ?? ETIQUETA_CONFIANZA.baja!).texto}
                    </span>
                    {analisis.columnasMes.length >= 3 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[0.625rem] font-medium text-primary">
                        <CalendarRange className="size-3" aria-hidden />
                        formato por meses
                      </span>
                    ) : null}
                    {analisis.filas.length > 0 ? (
                      <span className="text-[0.625rem] text-muted-foreground">
                        {analisis.filas.length} {analisis.filas.length === 1 ? 'actividad' : 'actividades'}
                        {analisis.omitidas.length > 0
                          ? ` · ${analisis.omitidas.length} ${analisis.omitidas.length === 1 ? 'fila omitida' : 'filas omitidas'}`
                          : ''}
                      </span>
                    ) : null}
                  </div>
                  <ul className="flex max-h-24 flex-col gap-0.5 overflow-y-auto text-[0.625rem] leading-snug text-muted-foreground">
                    {analisis.notas.map((n, i) => (
                      <li
                        key={i}
                        className={cn(
                          'flex items-start gap-1',
                          n.tono === 'ok' && 'text-emerald-600 dark:text-emerald-400',
                          n.tono === 'aviso' && 'text-yellow-600 dark:text-yellow-400',
                        )}
                      >
                        <BadgeCheck className="mt-0.5 size-3 shrink-0" aria-hidden />
                        <span>{n.texto}</span>
                      </li>
                    ))}
                  </ul>
                  {analisis.omitidas.length > 0 ? (
                    <details className="text-[0.625rem] text-muted-foreground">
                      <summary className="cursor-pointer select-none">
                        Ver {analisis.omitidas.length} {analisis.omitidas.length === 1 ? 'fila omitida' : 'filas omitidas'}
                      </summary>
                      <ul className="mt-1 flex max-h-20 flex-col gap-0.5 overflow-y-auto">
                        {analisis.omitidas.map((o) => (
                          <li key={`${o.indice}-${o.nombre}`} className="truncate">
                            <span className="font-mono text-[0.5625rem] text-muted-foreground/70">
                              fila {o.indice}
                            </span>{' '}
                            {o.nombre || '(vacía)'} — {o.motivo}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </div>
              ) : null}

              <Separator />

              {/* Paso 3: mapeo de columnas */}
              {analisis ? (
                <div className="flex flex-col gap-2">
                  <p className="text-[0.6875rem] font-medium text-muted-foreground uppercase">
                    Columnas detectadas (ajuste si hace falta)
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {CAMPOS.map((c) => (
                      <div key={String(c.clave)} className="flex flex-col gap-1">
                        <span className="text-[0.6875rem] text-muted-foreground">{c.etiqueta}</span>
                        <Select
                          value={indiceCampo(c.clave) === null ? 'ninguna' : String(indiceCampo(c.clave))}
                          onValueChange={(v) => reasignar(c.clave, v === 'ninguna' ? null : Number(v))}
                        >
                          <SelectTrigger className="h-7 text-[0.6875rem]" aria-label={c.etiqueta}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="max-h-56">
                            <SelectItem value="ninguna" className="text-xs">
                              — ninguna —
                            </SelectItem>
                            {analisis.encabezados.map((e, i) => (
                              <SelectItem key={`${e}-${i}`} value={String(i)} className="text-xs">
                                {e}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>

                  <label className="flex cursor-pointer items-start gap-2 rounded-md border p-2 text-xs">
                    <input
                      type="checkbox"
                      checked={omitirResumen}
                      onChange={(e) => setOmitirResumen(e.target.checked)}
                      className="mt-0.5 size-3.5 accent-primary"
                      aria-label="Omitir filas de totales y encabezados de grupo"
                    />
                    <span className="min-w-0">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <ListFilter className="size-3.5" aria-hidden />
                        Omitir filas de totales y encabezados de grupo
                      </span>
                      <span className="block text-[0.625rem] leading-snug text-muted-foreground">
                        «TOTAL…», «SUBTOTAL…» y filas de sección sin fechas ni importes (p. ej.
                        «1. CIMENTACIÓN») no se importan como actividades.
                      </span>
                    </span>
                  </label>

                  <Separator />

                  {/* Paso 4: vista previa */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium">
                      {validas.length} de {filas.length} filas listas
                    </span>
                    {conAdvertencia.length > 0 ? (
                      <span className="inline-flex items-center gap-1 text-yellow-500">
                        <TriangleAlert className="size-3.5" />
                        {conAdvertencia.length} con avisos
                      </span>
                    ) : null}
                    {fueraPlazo.size > 0 && textoPlazo && !extender ? (
                      <span className="inline-flex items-center gap-1 text-destructive">
                        <TriangleAlert className="size-3.5" />
                        {fueraPlazo.size} fuera del plazo del objeto
                      </span>
                    ) : null}
                    {extender && extension ? (
                      <span className="inline-flex items-center gap-1 text-primary">
                        <UnfoldVertical className="size-3.5" aria-hidden />
                        el plazo del objeto se extiende
                      </span>
                    ) : null}
                    {textoPlazo ? (
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <CalendarRange className="size-3.5" aria-hidden />
                        plazo: {textoPlazo}
                      </span>
                    ) : null}
                  </div>

                  {/* v1.29.0: el cronograma importado se sale del plazo
                      del objeto — ofrecer ENSANCHARLO para conservar todas
                      las filas (o desmarcar y descartar las que sobran). */}
                  {extension ? (
                    <label
                      className={cn(
                        'flex cursor-pointer items-start gap-2 rounded-md border p-2 text-xs',
                        extender
                          ? 'border-primary/40 bg-primary/10'
                          : 'border-yellow-500/40 bg-yellow-500/10',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={extender}
                        onChange={(e) => setExtender(e.target.checked)}
                        className="mt-0.5 size-3.5 accent-primary"
                        aria-label="Extender el plazo del objeto al rango del cronograma importado"
                      />
                      <span className="min-w-0">
                        <span
                          className={cn(
                            'font-medium',
                            extender ? 'text-primary' : 'text-yellow-600 dark:text-yellow-400',
                          )}
                        >
                          Extender el plazo del objeto a {extension.rangoPropuesto}
                        </span>
                        <span className="block text-[0.625rem] leading-snug text-muted-foreground">
                          {fueraPlazo.size}{' '}
                          {fueraPlazo.size === 1
                            ? 'fila del cronograma cae fuera'
                            : 'filas del cronograma caen fuera'}{' '}
                          del plazo vigente ({extension.rangoActual}). Marcada: se importan TODAS las
                          filas y el plazo de ejecución del objeto se actualiza en la misma operación.
                          Desmarcada: esas filas se descartan.
                        </span>
                      </span>
                    </label>
                  ) : null}

                  <div className="max-h-56 overflow-auto rounded-md border">
                    <div className="min-w-max text-[0.6875rem]">
                      <div className="grid grid-cols-[5rem_1fr_5.5rem_5.5rem_4rem_5.5rem_3.5rem] gap-1 border-b bg-muted/40 px-2 py-1 font-medium text-muted-foreground">
                        <span>Código</span>
                        <span>Actividad</span>
                        <span>Inicio</span>
                        <span>Fin</span>
                        <span>Dur.</span>
                        <span>Costo</span>
                        <span>%</span>
                      </div>
                      {filas.map((f, i) => (
                        <div
                          key={i}
                          className={cn(
                            'grid grid-cols-[5rem_1fr_5.5rem_5.5rem_4rem_5.5rem_3.5rem] gap-1 border-b border-border/40 px-2 py-1',
                            !f.nombre.trim() && 'opacity-50',
                            fueraPlazo.has(i) && !extender && 'bg-destructive/10',
                          )}
                          title={
                            fueraPlazo.has(i) && !extender
                              ? `Fuera del plazo del objeto (${textoPlazo}): no se importará${
                                  extension ? ' — o extienda el plazo para conservarla' : ''
                                }`
                              : f.advertencia
                          }
                        >
                          <span className="truncate font-mono">{f.codigo ?? '—'}</span>
                          <span className="truncate">{f.nombre || '(sin nombre)'}</span>
                          <span className="tabular-nums">{f.fechaInicio ?? '—'}</span>
                          <span className="tabular-nums">{f.fechaFin ?? '—'}</span>
                          <span className="tabular-nums">{f.duracionDias ?? '—'}</span>
                          <span className="tabular-nums">{f.costoPlanificado ?? '—'}</span>
                          <span className="tabular-nums">{f.progreso ?? '—'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <p className="text-[0.625rem] leading-snug text-muted-foreground">
                    Las fechas aceptan DD/MM/AAAA, AAAA-MM-DD y seriales de Excel; si el archivo es
                    americano (MM/DD/AAAA) se detecta solo. Los números aceptan formato cubano
                    (1.234,56) y americano. Las filas sin plan se completan con duración cuando es
                    posible (inicio + duración → fin).
                    {textoPlazo
                      ? extender && extension
                        ? ` El plazo del objeto se EXTENDERÁ a ${extension.rangoPropuesto}: todas las filas entran y ninguna fecha queda fuera (vínculo al 100 %).`
                        : ` Las fechas deben caer dentro del plazo del objeto (${textoPlazo}): las filas fuera de él se marcan en rojo, se descartan… o extienda el plazo con la casilla de arriba.`
                      : ''}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Alternativa rápida: pegar texto */}
          {libro === null ? (
            <div className="rounded-md border border-dashed p-3">
              <p className="text-xs text-muted-foreground">
                ¿No tiene el Excel a mano? Pegue las filas como texto (una por línea, con
                separadores | o tab):
              </p>
              <textarea
                className="mt-2 min-h-24 w-full rounded-md border bg-background/60 p-2 font-mono text-[0.6875rem]"
                placeholder={'A-1 | Excavación | 05/01/2026 | 20/01/2026 | | 50000\nA-2 Cimentación 21/01/2026 45d 120000'}
                onChange={(e) => {
                  const texto = e.target.value
                  setTextoPegado(texto.trim() ? texto : null)
                }}
              />
              {textoPegado ? (
                <p className="mt-1 text-[0.625rem] text-muted-foreground">
                  {validas.length} {validas.length === 1 ? 'actividad detectada' : 'actividades detectadas'} en el texto pegado.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={reiniciar} disabled={ocupado}>
            Reiniciar
          </Button>
          <Button
            size="sm"
            disabled={ocupado || procesando || validas.length === 0}
            onClick={async () => {
              await onImportar(
                validas,
                textoPegado !== null ? 'MANUAL' : 'EXCEL',
                textoPegado !== null ? 'texto pegado' : (libro?.nombreArchivo ?? null),
                extender && Boolean(extension),
              )
              reiniciar()
              onCerrar()
            }}
          >
            {ocupado ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
            {extender && extension
              ? `Importar ${validas.length} ${validas.length === 1 ? 'actividad' : 'actividades'} y extender el plazo`
              : `Importar ${validas.length} ${validas.length === 1 ? 'actividad' : 'actividades'}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
