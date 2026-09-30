'use client'

// ===================================================================
// DIÁLOGO: Importar cronograma desde EXCEL (v1.28.0)
// ===================================================================
// Asistente de importación de cronogramas ya elaborados (Excel /
// CSV / cualquier hoja que SheetJS lea):
//   1. El usuario sube el archivo.
//   2. Se detectan las columnas por el encabezado (mapearColumnasExcel)
//      y se puede REASIGNAR cada campo a mano.
//   3. Vista previa editable con advertencias por fila (fechas
//      invertidas, filas sin nombre…).
//   4. «Importar N actividades» → PUT masivo (transaccional).
//
// El parseo ocurre EN EL CLIENTE (xlsx ya es dependencia de la
// app); el servidor solo recibe filas ya normalizadas.
// ===================================================================

import { useMemo, useRef, useState } from 'react'
import { FileSpreadsheet, Loader2, Upload, TriangleAlert, CalendarRange } from 'lucide-react'
import {
  mapearColumnasExcel,
  filaDesdeExcel,
  parsearFilasTexto,
  validarActividadEnPlazo,
  type FilaImportada,
  type MapaColumnas,
  type PlazoObjeto,
} from '@/domain/cronograma-actividades'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

interface DialogoImportarExcelProps {
  abierto: boolean
  onCerrar: () => void
  ocupado?: boolean
  /** Plazo del objeto (cronograma de ejecución): las filas con
   *  fechas fuera de él se marcan y el servidor las descarta
   *  (vínculo al 100 %, v1.28.2). */
  plazoObjeto?: PlazoObjeto
  /** Devuelve las filas validadas para el PUT masivo. */
  onImportar: (
    filas: FilaImportada[],
    origen: 'EXCEL' | 'MANUAL',
    nombreArchivo: string | null,
  ) => Promise<void>
}

const CAMPOS: { clave: keyof MapaColumnas; etiqueta: string }[] = [
  { clave: 'codigo', etiqueta: 'Código' },
  { clave: 'nombre', etiqueta: 'Actividad (nombre) *' },
  { clave: 'inicio', etiqueta: 'Inicio' },
  { clave: 'fin', etiqueta: 'Fin' },
  { clave: 'duracion', etiqueta: 'Duración' },
  { clave: 'costo', etiqueta: 'Costo CUP' },
  { clave: 'responsable', etiqueta: 'Responsable' },
  { clave: 'progreso', etiqueta: 'Avance %' },
]

export function DialogoImportarExcel({
  abierto,
  onCerrar,
  ocupado = false,
  plazoObjeto,
  onImportar,
}: DialogoImportarExcelProps) {
  const [nombreArchivo, setNombreArchivo] = useState<string | null>(null)
  const [hoja, setHoja] = useState<string[][]>([]) // matriz cruda
  const [encabezados, setEncabezados] = useState<string[]>([])
  const [mapa, setMapa] = useState<MapaColumnas | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [procesando, setProcesando] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const filas = useMemo(() => {
    if (!mapa || hoja.length < 2) return []
    return hoja.slice(1).map((fila) => filaDesdeExcel(fila, mapa))
  }, [hoja, mapa])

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

  const validas = filas.filter((f) => f.nombre.trim() !== '')
  const conAdvertencia = filas.filter((f) => f.advertencia)

  const reiniciar = () => {
    setNombreArchivo(null)
    setHoja([])
    setEncabezados([])
    setMapa(null)
    setError(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const cargarArchivo = async (archivo: File) => {
    setError(null)
    setProcesando(true)
    try {
      const XLSX = await import('xlsx')
      const buffer = await archivo.arrayBuffer()
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true })
      const hojaNombre = wb.SheetNames[0]
      if (!hojaNombre) throw new Error('El archivo no tiene hojas')
      const matriz = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[hojaNombre], {
        header: 1,
        raw: true,
        defval: null,
      })
      const filasUtiles = (matriz as unknown[][]).filter(
        (f) => f && f.some((c) => c !== null && c !== undefined && String(c).trim() !== ''),
      )
      if (filasUtiles.length < 2) {
        throw new Error('La hoja necesita una fila de encabezados y al menos una fila de datos')
      }
      const enc = (filasUtiles[0] ?? []).map((c, i) =>
        c === null || c === undefined || String(c).trim() === '' ? `Columna ${i + 1}` : String(c).trim(),
      )
      const detectado = mapearColumnasExcel(enc)
      // Normalizar longitud de filas.
      const cuerpo = filasUtiles.slice(1).map((f) => {
        const fila = [...(f ?? [])]
        while (fila.length < enc.length) fila.push(null)
        return fila.map((c) => (c === undefined ? null : c)) as unknown[]
      })
      setNombreArchivo(archivo.name)
      setEncabezados(enc)
      setMapa(detectado)
      setHoja([enc as unknown[] as string[], ...cuerpo.map((f) => f.map((c) => (c === null ? '' : String(c))) as string[])])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo leer el archivo')
      reiniciar()
    } finally {
      setProcesando(false)
    }
  }

  const reasignar = (clave: keyof MapaColumnas, indice: number | null) => {
    if (!mapa) return
    setMapa({ ...mapa, [clave]: indice } as MapaColumnas)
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
            Suba la hoja del cronograma (Excel o CSV). Las columnas se detectan por su encabezado y
            puede reasignarlas; después revise la vista previa e importe.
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
              {nombreArchivo ? 'Cambiar archivo' : 'Elegir archivo'}
            </Button>
            {nombreArchivo ? (
              <span className="truncate text-xs text-muted-foreground">{nombreArchivo}</span>
            ) : null}
          </div>

          {error ? (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}

          {/* Paso 2: mapeo de columnas */}
          {mapa && encabezados.length > 0 ? (
            <div className="flex flex-col gap-2">
              <p className="text-[0.6875rem] font-medium text-muted-foreground uppercase">
                Columnas detectadas (ajuste si hace falta)
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CAMPOS.map((c) => (
                  <div key={String(c.clave)} className="flex flex-col gap-1">
                    <span className="text-[0.6875rem] text-muted-foreground">{c.etiqueta}</span>
                    <Select
                      value={mapa[c.clave] === null ? 'ninguna' : String(mapa[c.clave])}
                      onValueChange={(v) => reasignar(c.clave, v === 'ninguna' ? null : Number(v))}
                    >
                      <SelectTrigger className="h-7 text-[0.6875rem]" aria-label={c.etiqueta}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-56">
                        <SelectItem value="ninguna" className="text-xs">
                          — ninguna —
                        </SelectItem>
                        {encabezados.map((e, i) => (
                          <SelectItem key={`${e}-${i}`} value={String(i)} className="text-xs">
                            {e}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>

              <Separator />

              {/* Paso 3: vista previa */}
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
                {fueraPlazo.size > 0 && textoPlazo ? (
                  <span className="inline-flex items-center gap-1 text-destructive">
                    <TriangleAlert className="size-3.5" />
                    {fueraPlazo.size} fuera del plazo del objeto
                  </span>
                ) : null}
                {textoPlazo ? (
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <CalendarRange className="size-3.5" aria-hidden />
                    plazo: {textoPlazo}
                  </span>
                ) : null}
              </div>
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
                        fueraPlazo.has(i) && 'bg-destructive/10',
                      )}
                      title={
                        fueraPlazo.has(i)
                          ? `Fuera del plazo del objeto (${textoPlazo}): no se importará`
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
                Las fechas aceptan DD/MM/AAAA, AAAA-MM-DD y seriales de Excel. Los números aceptan
                formato cubano (1.234,56) y americano. Filas sin nombre se descartan.
                {textoPlazo
                  ? ` Las fechas deben caer dentro del plazo del objeto (${textoPlazo}): las filas fuera de él se marcan en rojo y no se importan.`
                  : ''}
              </p>
            </div>
          ) : null}

          {/* Alternativa rápida: pegar texto */}
          {hoja.length === 0 ? (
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
                  if (!texto.trim()) return
                  const filasTexto = parsearFilasTexto(texto)
                  const enc = ['Código', 'Actividad', 'Inicio', 'Fin', 'Duración', 'Costo', 'Avance %']
                  setNombreArchivo('texto pegado')
                  setEncabezados(enc)
                  setHoja([
                    enc,
                    ...filasTexto.map((f) => [
                      f.codigo ?? '',
                      f.nombre,
                      f.fechaInicio ?? '',
                      f.fechaFin ?? '',
                      f.duracionDias !== null ? String(f.duracionDias) : '',
                      f.costoPlanificado !== null ? String(f.costoPlanificado) : '',
                      f.progreso !== null ? String(f.progreso) : '',
                    ]),
                  ])
                  setMapa(mapearColumnasExcel(enc))
                }}
              />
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
              await onImportar(validas, 'EXCEL', nombreArchivo)
              reiniciar()
              onCerrar()
            }}
          >
            {ocupado ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
            Importar {validas.length} {validas.length === 1 ? 'actividad' : 'actividades'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
