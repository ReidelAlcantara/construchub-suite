'use client'

// ===================================================================
// DATA TABLE — tabla unificada (Sprint 2 · Capa 3)
// Plan UI Nivel Dios · docs/UI-NIVEL-DIOS.md
// ===================================================================
// ANTES: obras usaba cards propias, vales/facturas repetían el mismo
// card con DatoMini duplicado; sin orden, sin paginación, cada lista
// con su búsqueda. AHORA: una sola tabla base compartida con:
// - Orden por columna (clic en cabecera: asc → desc → sin orden)
// - Paginación (10/25/50 por página) + "Mostrando X–Y de Z"
// - Densidad conmutable (cómoda / compacta)
// - Responsive: ≥md tabla real; <md tarjetas con las mismas columnas
// - Skeleton con la misma forma que el dato (Capa 5) y EstadoVacio
//   homologado (Sprint 1)
// - Filas con stagger 30ms · prefers-reduced-motion (Capa 6)
// Regla de oro: presentación pura — cero cambios de API.
// ===================================================================

import { useMemo, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Rows2,
  Rows3,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui/table'
import { Button } from '../../../components/ui/button'
import { Card } from '../../../components/ui/card'
import { Skeleton } from '../../../components/ui/skeleton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../../components/ui/dropdown-menu'
import { cn } from '../../../lib/utils'
import { EstadoVacio } from './estado-vacio'
import { FilasSkeleton } from '../skeletons'
import { delayStagger, useMotionReducido, transicionEntrada } from './motion'

function entradaFila(indice: number, reducido: boolean) {
  return { ...transicionEntrada(reducido), delay: delayStagger(indice, reducido) }
}

// -------------------------------------------------------------------
// Tipos
// -------------------------------------------------------------------

export interface ColumnaTabla<T> {
  key: string
  header: string
  /** Valor "plano": ordenar y vista tarjeta. Si falta, la columna no es ordenable. */
  valor?: (fila: T) => string | number | null | undefined
  /** Render de la celda en tabla. Por defecto, valor() con "—" para nulos. */
  celda?: (fila: T) => ReactNode
  /** Alineación de cabecera y celdas. Por defecto 'left'. */
  align?: 'left' | 'right' | 'center'
  /** Incluir la columna en la vista tarjeta (mobile). Por defecto sí. */
  enTarjeta?: boolean
  /** Clases extra para th/td (ancho, etc.). */
  className?: string
}

interface Vacio {
  icono: LucideIcon
  titulo: string
  descripcion?: string
  accion?: ReactNode
}

type Orden = { key: string; dir: 'asc' | 'desc' } | null

const TAM_PAGINAS = [10, 25, 50]

// -------------------------------------------------------------------
// Componente
// -------------------------------------------------------------------

export function DataTable<T>({
  columnas,
  filas,
  keyDe,
  cargando = false,
  onFilaClick,
  acciones,
  accionesHeader = 'Acciones',
  ordenInicial,
  tamanoPagina = 10,
  etiquetaFilas = 'registros',
  vacio,
  className,
}: {
  columnas: ColumnaTabla<T>[]
  filas: T[]
  keyDe: (fila: T) => string
  cargando?: boolean
  onFilaClick?: (fila: T) => void
  /** Acciones al final de cada fila (editar, eliminar…). Recibe fila. */
  acciones?: (fila: T) => ReactNode
  accionesHeader?: string
  ordenInicial?: { key: string; dir: 'asc' | 'desc' }
  tamanoPagina?: number
  etiquetaFilas?: string
  vacio: Vacio
  className?: string
}) {
  const reducido = useMotionReducido()
  const [orden, setOrden] = useState<Orden>(ordenInicial ?? null)
  const [pagina, setPagina] = useState(0)
  const [tam, setTam] = useState(tamanoPagina)
  const [denso, setDenso] = useState(false)

  // Al cambiar el total (filtro/búsqueda/refresh), volver a la página 1.
  // Patrón "ajustar estado durante el render" (recomendado por React en
  // lugar de setState dentro de useEffect — regla set-state-in-effect):
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  const [totalPrevio, setTotalPrevio] = useState(filas.length)
  if (totalPrevio !== filas.length) {
    setTotalPrevio(filas.length)
    setPagina(0)
  }

  const ordenadas = useMemo(() => {
    if (!orden) return filas
    const col = columnas.find((c) => c.key === orden.key)
    if (!col?.valor) return filas
    const dir = orden.dir === 'asc' ? 1 : -1
    return [...filas].sort((a, b) => {
      const va = col.valor!(a) ?? ''
      const vb = col.valor!(b) ?? ''
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir
      return (
        String(va).localeCompare(String(vb), 'es', {
          numeric: true,
          sensitivity: 'base',
        }) * dir
      )
    })
  }, [filas, orden, columnas])

  const total = ordenadas.length
  const paginas = Math.max(1, Math.ceil(total / tam))
  const paginaActual = Math.min(pagina, paginas - 1)
  const visibles = ordenadas.slice(
    paginaActual * tam,
    paginaActual * tam + tam,
  )

  const alternarOrden = (key: string) => {
    setOrden((prev) => {
      if (prev?.key !== key) return { key, dir: 'asc' }
      if (prev.dir === 'asc') return { key, dir: 'desc' }
      return null
    })
  }

  const alignCls = (a?: 'left' | 'right' | 'center') =>
    a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left'

  const renderValor = (v: string | number | null | undefined) =>
    v === null || v === undefined || v === '' ? (
      <span className="text-muted-foreground/50">—</span>
    ) : (
      <span className="truncate">{String(v)}</span>
    )

  const celdaTabla = (col: ColumnaTabla<T>, fila: T) =>
    col.celda ? col.celda(fila) : renderValor(col.valor?.(fila))

  // Densidad: relleno vertical de filas y tarjetas
  const py = denso ? 'py-1.5' : 'py-3'
  const pyTarjeta = denso ? 'p-2.5' : 'p-3.5'

  const desde = total === 0 ? 0 : paginaActual * tam + 1
  const hasta = Math.min((paginaActual + 1) * tam, total)

  // Columnas visibles en la vista tarjeta (mobile), sin la principal (índice 0)
  const columnasTarjeta = columnas
    .map((col, i) => ({ col, i }))
    .filter(({ col, i }) => i > 0 && col.enTarjeta !== false)

  return (
    <Card
      className={cn(
        'bg-card/40 backdrop-blur-sm overflow-hidden',
        className,
      )}
    >
      {/* Barra de herramientas: contador + densidad */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border/50">
        <p className="text-xs text-muted-foreground truncate">
          {cargando
            ? 'Cargando…'
            : total === 0
              ? `Sin ${etiquetaFilas}`
              : `${total} ${etiquetaFilas}`}
        </p>
        {!cargando && total > 0 && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 flex-shrink-0"
            onClick={() => setDenso((d) => !d)}
            title={denso ? 'Densidad cómoda' : 'Densidad compacta'}
          >
            {denso ? <Rows3 className="h-4 w-4" /> : <Rows2 className="h-4 w-4" />}
          </Button>
        )}
      </div>

      {cargando ? (
        <div className="p-4">
          {/* Misma forma que el dato real (Capa 5) */}
          <div className="hidden md:block">
            <SkeletonFilasTabla
              filas={Math.min(tam, 6)}
              columnas={columnas.length + (acciones ? 1 : 0)}
            />
          </div>
          <div className="md:hidden">
            <FilasSkeleton filas={4} />
          </div>
        </div>
      ) : total === 0 ? (
        <div className="p-4">
          <EstadoVacio
            icono={vacio.icono}
            titulo={vacio.titulo}
            descripcion={vacio.descripcion}
            accion={vacio.accion}
            className="border-0 bg-transparent"
          />
        </div>
      ) : (
        <>
          {/* ============ VISTA TABLA (≥md) ============ */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {columnas.map((col) => {
                    const ordenable = !!col.valor
                    const activo = orden?.key === col.key
                    return (
                      <TableHead
                        key={col.key}
                        className={cn(
                          'text-muted-foreground text-xs uppercase tracking-wider',
                          alignCls(col.align),
                          col.className,
                        )}
                      >
                        {ordenable ? (
                          <button
                            type="button"
                            onClick={() => alternarOrden(col.key)}
                            className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                            title={
                              activo
                                ? orden?.dir === 'asc'
                                  ? 'Orden ascendente (clic: descendente)'
                                  : 'Orden descendente (clic: quitar)'
                                : 'Ordenar por esta columna'
                            }
                          >
                            {col.header}
                            {activo ? (
                              orden?.dir === 'asc' ? (
                                <ArrowUp className="h-3 w-3 text-primary" />
                              ) : (
                                <ArrowDown className="h-3 w-3 text-primary" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-40" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </TableHead>
                    )
                  })}
                  {acciones && (
                    <TableHead className="text-right text-muted-foreground text-xs uppercase tracking-wider w-24">
                      {accionesHeader}
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibles.map((fila, i) => (
                  <motion.tr
                    key={keyDe(fila)}
                    initial={{ opacity: 0, y: reducido ? 0 : 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={entradaFila(i, reducido)}
                    onClick={onFilaClick ? () => onFilaClick(fila) : undefined}
                    className={cn(
                      'border-b border-border/50 transition-colors',
                      onFilaClick && 'cursor-pointer hover:bg-primary/5',
                      !onFilaClick && 'hover:bg-muted/40',
                      py,
                    )}
                  >
                    {columnas.map((col) => (
                      <TableCell
                        key={col.key}
                        className={cn('align-middle', alignCls(col.align), col.className, py)}
                      >
                        <div className="max-w-[20rem] truncate">{celdaTabla(col, fila)}</div>
                      </TableCell>
                    ))}
                    {acciones && (
                      <TableCell className={cn('text-right', py)}>
                        <div
                          className="flex items-center justify-end gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {acciones(fila)}
                        </div>
                      </TableCell>
                    )}
                  </motion.tr>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* ============ VISTA TARJETAS (<md) ============ */}
          <div className="md:hidden p-3 space-y-2.5">
            {visibles.map((fila, i) => {
              const principal = columnas[0]
              return (
                <motion.div
                  key={keyDe(fila)}
                  initial={{ opacity: 0, y: reducido ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={entradaFila(i, reducido)}
                  className={cn(
                    'rounded-xl border border-border bg-card/50 overflow-hidden',
                    onFilaClick && 'cursor-pointer hover:border-primary/40',
                  )}
                  onClick={onFilaClick ? () => onFilaClick(fila) : undefined}
                >
                  {/* Encabezado: columna principal + acciones */}
                  <div
                    className={cn(
                      'flex items-start justify-between gap-2',
                      pyTarjeta,
                    )}
                  >
                    <div className="min-w-0 flex-1 text-sm font-medium">
                      {celdaTabla(principal, fila)}
                    </div>
                    {acciones && (
                      <div
                        className="flex items-center gap-1 flex-shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {acciones(fila)}
                      </div>
                    )}
                  </div>
                  {/* Resto de columnas en grid etiqueta:valor */}
                  {columnasTarjeta.length > 0 && (
                    <div
                      className={cn(
                        'grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-border/50',
                        pyTarjeta,
                      )}
                    >
                      {columnasTarjeta.map(({ col }) => (
                        <div key={col.key} className="min-w-0">
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                            {col.header}
                          </p>
                          <div className="text-xs truncate">
                            {celdaTabla(col, fila)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )
            })}
          </div>

          {/* ============ PAGINACIÓN ============ */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 px-4 py-2.5 border-t border-border/50 text-xs text-muted-foreground">
            <span className="num-tabular">
              Mostrando {desde}–{hasta} de {total} {etiquetaFilas}
            </span>
            <div className="flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-7 px-2 text-xs">
                    {tam} por página
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {TAM_PAGINAS.map((t) => (
                    <DropdownMenuItem
                      key={t}
                      onClick={() => {
                        setTam(t)
                        setPagina(0)
                      }}
                      className={cn(t === tam && 'font-semibold text-primary')}
                    >
                      {t} por página
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  disabled={paginaActual === 0}
                  onClick={() => setPagina((p) => Math.max(0, p - 1))}
                  title="Página anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-1 num-tabular">
                  Página {paginaActual + 1} de {paginas}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  disabled={paginaActual >= paginas - 1}
                  onClick={() =>
                    setPagina((p) => Math.min(paginas - 1, p + 1))
                  }
                  title="Página siguiente"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </Card>
  )
}

// -------------------------------------------------------------------
// Skeleton de tabla (misma forma que la vista real)
// -------------------------------------------------------------------

function SkeletonFilasTabla({ filas, columnas }: { filas: number; columnas: number }) {
  return (
    <div className="space-y-3">
      {/* Cabecera */}
      <div className="flex gap-3">
        {Array.from({ length: columnas }).map((_, j) => (
          <Skeleton key={`h${j}`} className="h-4 flex-1" />
        ))}
      </div>
      {/* Filas */}
      {Array.from({ length: filas }).map((_, i) => (
        <div key={i} className="flex gap-3 items-center">
          {Array.from({ length: columnas }).map((_, j) => (
            <Skeleton key={`${i}-${j}`} className="h-6 flex-1" />
          ))}
        </div>
      ))}
    </div>
  )
}
