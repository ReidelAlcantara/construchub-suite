// ===================================================================
// COMPONENTE: FotosObrasPanel — galería fotográfica de obras
// ===================================================================
// Permite llevar un registro fotográfico mensual, semanal o
// detallado de los objetos de obra en ejecución.
//
// Funciones:
//   - Subir fotos (drag & drop + selección)
//   - Filtrar por obra y periodo
//   - Galería visual con lightbox
//   - Editar descripción y periodo
//   - Eliminar fotos
// ===================================================================

'use client'

import { useState, useRef, useMemo } from 'react'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Camera, Upload, Loader2, Trash2, Search, X, Image as ImageIcon,
  Calendar, Building2, Filter, ChevronLeft, ChevronRight, Pencil, Check, History,
} from 'lucide-react'
import { Card, CardContent } from '../../../components/ui/card'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Badge } from '../../../components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../../../components/ui/select'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '../../../components/ui/alert-dialog'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '../../../components/ui/dialog'
import { Textarea } from '../../../components/ui/textarea'
import { ImagenAmpliable } from '../compartidos/visor-adjunto'
import { useFotosObra, useSubirFotoObra, useEliminarFotoObra, useActualizarFotoObra, type FotoObraItem, type PeriodoFoto } from '../../viewmodels/fotos-obra.viewmodel'
import { useObras } from '../../viewmodels/obras.viewmodel'
import { useObjetosObra } from '../../viewmodels/objetos.viewmodel'
import { usePuedeEscribir } from '../conexion/conexion-indicator'
import { GradientText, GlowBadge } from '../ui-futurista'
import { toast } from 'sonner'
import { fechaHoyLocal, formatTiempoRelativo, formatFechaHoraLocal } from '../../../lib/format'
import { cn } from '../../../lib/utils'
import { formatFechaUTC as formatDate } from '../../../lib/format'
import { rutaInterna } from '../../../rutas'


function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const PERIODO_LABELS: Record<PeriodoFoto, string> = {
  SEMANAL: 'Semanal',
  MENSUAL: 'Mensual',
  DETALLADO: 'Detallado',
}

const PERIODO_COLORS: Record<PeriodoFoto, string> = {
  SEMANAL: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  MENSUAL: 'bg-violet-500/10 text-violet-500 border-violet-500/20',
  DETALLADO: 'bg-muted/30 text-muted-foreground border-border',
}

export function FotosObrasPanel() {
  const { offline } = usePuedeEscribir()
  const { data: obras = [] } = useObras()
  const [obraFiltro, setObraFiltro] = useState<string>('todas')
  const [periodoFiltro, setPeriodoFiltro] = useState<string>('todos')

  const filtros = {
    obraId: obraFiltro !== 'todas' ? obraFiltro : undefined,
    periodo: periodoFiltro !== 'todos' ? periodoFiltro as PeriodoFoto : undefined,
  }

  const { data: fotos = [], isLoading } = useFotosObra(filtros)
  const subir = useSubirFotoObra()
  const eliminar = useEliminarFotoObra()
  const actualizar = useActualizarFotoObra()

  // Estado de subida
  const [dragOver, setDragOver] = useState(false)
  const [progreso, setProgreso] = useState(0)
  const [subiendo, setSubiendo] = useState(false)
  const [modalSubir, setModalSubir] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Estado de subida (formulario)
  const [subirObraId, setSubirObraId] = useState('')
  const [subirObjetoId, setSubirObjetoId] = useState('')
  const [subirDescripcion, setSubirDescripcion] = useState('')
  const [subirPeriodo, setSubirPeriodo] = useState<PeriodoFoto>('DETALLADO')
  const [subirFecha, setSubirFecha] = useState(fechaHoyLocal())
  const [archivoPendiente, setArchivoPendiente] = useState<File | null>(null)

  const { data: objetosObra = [] } = useObjetosObra(subirObraId || null)

  // Lightbox
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const [fotoEliminar, setFotoEliminar] = useState<FotoObraItem | null>(null)
  const [fotoEditar, setFotoEditar] = useState<FotoObraItem | null>(null)

  // Stats
  const stats = useMemo(() => {
    return {
      total: fotos.length,
      semanales: fotos.filter((f) => f.periodo === 'SEMANAL').length,
      mensuales: fotos.filter((f) => f.periodo === 'MENSUAL').length,
      detalladas: fotos.filter((f) => f.periodo === 'DETALLADO').length,
    }
  }, [fotos])

  // Agrupar por mes
  const fotosPorMes = useMemo(() => {
    const grupos = new Map<string, FotoObraItem[]>()
    for (const foto of fotos) {
      const d = new Date(foto.fecha)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleDateString('es-CU', { month: 'long', year: 'numeric', timeZone: 'UTC' })
      if (!grupos.has(key)) grupos.set(key, [])
      grupos.get(key)!.push(foto)
      // Guardar el label como propiedad del array
      ;(grupos.get(key) as FotoObraItem[] & { label?: string }).label = label
    }
    return Array.from(grupos.entries()).sort(([a], [b]) => b.localeCompare(a))
  }, [fotos])

  const handleSubir = async () => {
    if (!archivoPendiente || !subirObraId) {
      toast.error('Seleccione una obra y un archivo')
      return
    }

    setSubiendo(true)
    setProgreso(0)
    try {
      await subir.mutateAsync({
        archivo: archivoPendiente,
        obraId: subirObraId,
        objetoObraId: subirObjetoId || undefined,
        descripcion: subirDescripcion.trim() || undefined,
        periodo: subirPeriodo,
        fecha: subirFecha,
        onProgreso: setProgreso,
      })
      toast.success('Foto subida correctamente')
      setModalSubir(false)
      setArchivoPendiente(null)
      setSubirDescripcion('')
      setSubirObjetoId('')
      if (inputRef.current) inputRef.current.value = ''
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al subir')
    } finally {
      setSubiendo(false)
      setProgreso(0)
    }
  }

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0]
    if (archivo) {
      if (!archivo.type.startsWith('image/')) {
        toast.error('Solo se permiten imágenes')
        return
      }
      if (archivo.size > 10 * 1024 * 1024) {
        toast.error('La imagen excede el límite de 10 MB')
        return
      }
      setArchivoPendiente(archivo)
    }
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const archivo = e.dataTransfer.files?.[0]
    if (archivo && archivo.type.startsWith('image/') && archivo.size <= 10 * 1024 * 1024) {
      setArchivoPendiente(archivo)
    }
  }

  const handleEliminar = async () => {
    if (!fotoEliminar) return
    try {
      await eliminar.mutateAsync(fotoEliminar.id)
      toast.success('Foto eliminada')
      setFotoEliminar(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al eliminar')
    }
  }

  const handleGuardarEdicion = async (descripcion: string, periodo: PeriodoFoto) => {
    if (!fotoEditar) return
    try {
      await actualizar.mutateAsync({ id: fotoEditar.id, descripcion, periodo })
      toast.success('Foto actualizada')
      setFotoEditar(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al actualizar')
    }
  }

  // v1.41.0 — sello «Última edición» de una foto: nombre + tiempo
  // relativo (con tooltip de fecha y hora exactas); fotos legadas sin
  // sello caen al fallback (quien la subió + momento de subida).
  const selloFoto = (foto: FotoObraItem) => {
    const nombre = foto.nombreUltimaEdicion ?? foto.usuario.nombre
    const fecha = foto.ultimaEdicionEn ?? foto.createdAt
    return { nombre, fecha }
  }

  // v1.41.0 — abrir el lightbox de una foto estampa al usuario como
  // último en verla (apertura, fire-and-forget). La navegación con
  // flechas NO estampa (sería ruido: se estampa solo la apertura
  // explícita desde la tarjeta).
  const abrirLightbox = (foto: FotoObraItem, idx: number) => {
    fetch(rutaInterna(`/api/fotos-obra/${foto.id}/apertura`), { method: 'POST' }).catch(() => {})
    setLightboxIdx(idx)
  }

  const lightboxFoto = lightboxIdx !== null ? fotos[lightboxIdx] : null

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
            <Camera className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Fotos de <GradientText>Obras</GradientText>
            </h1>
            <p className="text-sm text-muted-foreground">
              Registro fotográfico de avance de obras
            </p>
          </div>
        </div>
        <Button
          onClick={() => setModalSubir(true)}
          disabled={offline}
          className="h-11 bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
        >
          <Upload className="mr-2 h-4 w-4" />
          Subir Foto
        </Button>
      </motion.div>

      {/* Stats */}
      {fotos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatChip icon={<Camera className="h-4 w-4" />} label="Total" value={stats.total} color="primary" />
          <StatChip icon={<Calendar className="h-4 w-4" />} label="Semanales" value={stats.semanales} color="blue" />
          <StatChip icon={<Calendar className="h-4 w-4" />} label="Mensuales" value={stats.mensuales} color="violet" />
          <StatChip icon={<ImageIcon className="h-4 w-4" />} label="Detalladas" value={stats.detalladas} color="green" />
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1 min-w-0">
          <Select value={obraFiltro} onValueChange={setObraFiltro}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Todas las obras" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas las obras</SelectItem>
              {obras.map((o) => (
                <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1 min-w-0">
          <Select value={periodoFiltro} onValueChange={setPeriodoFiltro}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Todos los periodos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los periodos</SelectItem>
              <SelectItem value="SEMANAL">Semanales</SelectItem>
              <SelectItem value="MENSUAL">Mensuales</SelectItem>
              <SelectItem value="DETALLADO">Detallados</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Galería */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : fotos.length === 0 ? (
        <Card className="border-dashed border-2 border-border bg-card/30">
          <CardContent className="p-12 text-center">
            <Camera className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground mb-4">
              No hay fotos registradas. Suba la primera foto para comenzar.
            </p>
            <Button onClick={() => setModalSubir(true)} disabled={offline}>
              <Upload className="mr-2 h-4 w-4" />
              Subir primera foto
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {fotosPorMes.map(([mesKey, fotosMes]) => {
            const label = (fotosMes as FotoObraItem[] & { label?: string }).label ?? mesKey
            return (
              <div key={mesKey}>
                <div className="flex items-center gap-2 mb-3">
                  <Calendar className="h-4 w-4 text-primary" />
                  <h3 className="font-display font-semibold text-sm capitalize">{label}</h3>
                  <Badge variant="outline" className="text-[10px]">{fotosMes.length} foto(s)</Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                  {fotosMes.map((foto) => {
                    const idx = fotos.indexOf(foto)
                    return (
                      <FotoCard
                        key={foto.id}
                        foto={foto}
                        onClick={() => abrirLightbox(foto, idx)}
                        onEditar={() => setFotoEditar(foto)}
                        onEliminar={() => setFotoEliminar(foto)}
                        disabled={offline}
                      />
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* === Modal Subir Foto === */}
      <Dialog open={modalSubir} onOpenChange={setModalSubir}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-primary" />
              Subir Foto de Obra
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Obra */}
            <div className="space-y-1.5">
              <Label className="text-xs">Obra *</Label>
              <Select value={subirObraId} onValueChange={(v) => { setSubirObraId(v); setSubirObjetoId('') }}>
                <SelectTrigger><SelectValue placeholder="Seleccionar obra..." /></SelectTrigger>
                <SelectContent>
                  {obras.map((o) => <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Objeto */}
            <div className="space-y-1.5">
              <Label className="text-xs">Objeto de obra (opcional)</Label>
              <Select value={subirObjetoId} onValueChange={setSubirObjetoId} disabled={!subirObraId}>
                <SelectTrigger><SelectValue placeholder={subirObraId ? 'Seleccionar...' : 'Seleccione obra'} /></SelectTrigger>
                <SelectContent>
                  {objetosObra.map((o) => <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Fecha + Periodo */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Fecha</Label>
                <Input type="date" value={subirFecha} onChange={(e) => setSubirFecha(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Periodo</Label>
                <Select value={subirPeriodo} onValueChange={(v) => setSubirPeriodo(v as PeriodoFoto)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DETALLADO">Detallado</SelectItem>
                    <SelectItem value="SEMANAL">Semanal</SelectItem>
                    <SelectItem value="MENSUAL">Mensual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Descripción */}
            <div className="space-y-1.5">
              <Label className="text-xs">Descripción (opcional)</Label>
              <Textarea
                value={subirDescripcion}
                onChange={(e) => setSubirDescripcion(e.target.value)}
                placeholder="Ej. Avance de cimentación, columna este, etc."
                rows={2}
              />
            </div>

            {/* Zona de drop */}
            <div
              onDrop={onDrop}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onClick={() => inputRef.current?.click()}
              className={cn(
                'relative rounded-xl border-2 border-dashed transition-all p-6 text-center cursor-pointer',
                subiendo ? 'border-primary bg-primary/5' : dragOver ? 'border-primary bg-primary/5 scale-[1.01]' : 'border-border hover:border-primary/50 hover:bg-muted/30'
              )}
            >
              <input ref={inputRef} type="file" accept="image/*" onChange={onInputChange} className="hidden" />
              {subiendo ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <p className="text-xs font-medium text-primary">Subiendo... {progreso}%</p>
                  <div className="w-full max-w-[200px] h-1.5 bg-muted rounded-full overflow-hidden">
                    <motion.div className="h-full bg-gradient-to-r from-primary to-accent" animate={{ width: `${progreso}%` }} />
                  </div>
                </div>
              ) : archivoPendiente ? (
                <div className="flex items-center gap-3 justify-center">
                  <ImageIcon className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <p className="text-xs font-medium truncate max-w-[200px]">{archivoPendiente.name}</p>
                    <p className="text-[10px] text-muted-foreground">{formatBytes(archivoPendiente.size)}</p>
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); setArchivoPendiente(null); if (inputRef.current) inputRef.current.value = '' }}>
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Upload className="h-5 w-5 text-primary" />
                  </div>
                  <p className="text-xs font-medium">Arrastre una imagen o haga clic</p>
                  <p className="text-[10px] text-muted-foreground">JPG, PNG, WebP · máx 10 MB</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setModalSubir(false)} disabled={subiendo}>
              Cancelar
            </Button>
            <Button
              className="flex-[2] bg-gradient-to-r from-primary to-accent text-primary-foreground"
              onClick={handleSubir}
              disabled={subiendo || !archivoPendiente || !subirObraId}
            >
              {subiendo ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              Subir Foto
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* === Lightbox (con zoom y rotación vía ImagenAmpliable) === */}
      <Dialog open={lightboxIdx !== null} onOpenChange={(open) => !open && setLightboxIdx(null)}>
        <DialogContent className="sm:max-w-4xl p-0 overflow-hidden">
          {lightboxFoto && (
            <div className="relative">
              <ImagenAmpliable
                url={lightboxFoto.url}
                alt={lightboxFoto.nombre}
                className="h-[70vh] w-full"
              />

              {/* Navegación */}
              {lightboxIdx! > 0 && (
                <button
                  onClick={() => setLightboxIdx(lightboxIdx! - 1)}
                  aria-label="Foto anterior"
                  className="absolute left-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full glass-strong flex items-center justify-center hover:bg-muted/60"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              {lightboxIdx! < fotos.length - 1 && (
                <button
                  onClick={() => setLightboxIdx(lightboxIdx! + 1)}
                  aria-label="Foto siguiente"
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full glass-strong flex items-center justify-center hover:bg-muted/60"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}

              {/* Info */}
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className={cn('border', PERIODO_COLORS[lightboxFoto.periodo])}>
                      {PERIODO_LABELS[lightboxFoto.periodo]}
                    </Badge>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDate(lightboxFoto.fecha)}
                    </span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Building2 className="h-3 w-3" />
                      {lightboxFoto.obra.nombre}
                    </span>
                    {lightboxFoto.objetoObra && (
                      <span className="text-xs text-muted-foreground">· {lightboxFoto.objetoObra.nombre}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setFotoEditar(lightboxFoto); setLightboxIdx(null) }}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => { setFotoEliminar(lightboxFoto); setLightboxIdx(null) }}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                {lightboxFoto.descripcion && (
                  <p className="text-sm text-muted-foreground">{lightboxFoto.descripcion}</p>
                )}
                <p className="text-[10px] text-muted-foreground/60">
                  Subida por {lightboxFoto.usuario.nombre} · {formatBytes(lightboxFoto.tamaño)}
                </p>
                {(() => {
                  // v1.41.0 — sello «Última edición» de la foto.
                  const { nombre, fecha } = selloFoto(lightboxFoto)
                  return (
                    <p
                      className="flex items-center gap-1 text-[10px] text-muted-foreground/80"
                      title={`Última edición: ${nombre} · ${formatFechaHoraLocal(fecha)}`}
                    >
                      <History className="h-3 w-3 text-primary/70" />
                      Última edición: <strong className="text-foreground">{nombre}</strong>
                      <span>· {formatTiempoRelativo(fecha)}</span>
                    </p>
                  )
                })()}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* === Modal Editar === */}
      {fotoEditar && (
        <EditarFotoDialog
          foto={fotoEditar}
          onClose={() => setFotoEditar(null)}
          onGuardar={handleGuardarEdicion}
          cargando={actualizar.isPending}
        />
      )}

      {/* === Confirmar eliminación === */}
      <AlertDialog open={!!fotoEliminar} onOpenChange={(open) => !open && setFotoEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              ¿Eliminar foto?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente la foto del{' '}
              <strong>{fotoEliminar ? formatDate(fotoEliminar.fecha) : ''}</strong>.
              <br /><br />
              <span className="text-destructive font-medium">⚠ Esta acción es irreversible.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleEliminar}
            >
              Sí, eliminar permanentemente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ===================================================================
// Subcomponentes
// ===================================================================

function FotoCard({
  foto, onClick, onEditar, onEliminar, disabled,
}: {
  foto: FotoObraItem
  onClick: () => void
  onEditar: () => void
  onEliminar: () => void
  disabled?: boolean
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="group relative rounded-xl overflow-hidden border border-border hover:border-primary/40 transition-all cursor-pointer"
      onClick={onClick}
    >
      <Image
        src={foto.url}
        alt={foto.nombre}
        width={400}
        height={160}
        sizes="(max-width: 768px) 50vw, 33vw"
        className="w-full h-40 object-cover group-hover:scale-105 transition-transform"
      />
      {/* Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

      {/* Badge periodo */}
      <div className="absolute top-2 left-2">
        <Badge className={cn('text-[9px] backdrop-blur-sm', PERIODO_COLORS[foto.periodo])}>
          {PERIODO_LABELS[foto.periodo]}
        </Badge>
      </div>

      {/* Botones */}
      <div className="absolute top-2 right-2 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
        <Button variant="ghost" size="icon" className="h-6 w-6 glass-strong" onClick={onEditar} disabled={disabled}>
          <Pencil className="h-3 w-3" />
        </Button>
        <Button variant="ghost" size="icon" className="h-6 w-6 glass-strong text-destructive" onClick={onEliminar} disabled={disabled}>
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>

      {/* Info */}
      <div className="absolute bottom-0 left-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <p className="text-[10px] text-white flex items-center gap-1">
          <Calendar className="h-2.5 w-2.5" />
          {formatDate(foto.fecha)}
        </p>
        {foto.descripcion && (
          <p className="text-[10px] text-white/80 truncate">{foto.descripcion}</p>
        )}
        {(() => {
          // v1.41.0 — sello compacto en la tarjeta (hover).
          const nombre = foto.nombreUltimaEdicion ?? foto.usuario.nombre
          const fecha = foto.ultimaEdicionEn ?? foto.createdAt
          return (
            <p
              className="flex items-center gap-1 text-[9px] text-white/70"
              title={`Última edición: ${nombre} · ${formatFechaHoraLocal(fecha)}`}
            >
              <History className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">{nombre}</span>
              <span className="shrink-0">· {formatTiempoRelativo(fecha)}</span>
            </p>
          )
        })()}
      </div>
    </motion.div>
  )
}

function EditarFotoDialog({
  foto, onClose, onGuardar, cargando,
}: {
  foto: FotoObraItem
  onClose: () => void
  onGuardar: (descripcion: string, periodo: PeriodoFoto) => void
  cargando: boolean
}) {
  const [descripcion, setDescripcion] = useState(foto.descripcion ?? '')
  const [periodo, setPeriodo] = useState<PeriodoFoto>(foto.periodo)

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar Foto</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <Image
            src={foto.url}
            alt={foto.nombre}
            width={400}
            height={160}
            className="w-full h-40 object-cover rounded-lg"
          />
          <div className="space-y-1.5">
            <Label className="text-xs">Descripción</Label>
            <Textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Descripción de la foto..."
              rows={2}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Periodo</Label>
            <Select value={periodo} onValueChange={(v) => setPeriodo(v as PeriodoFoto)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="DETALLADO">Detallado</SelectItem>
                <SelectItem value="SEMANAL">Semanal</SelectItem>
                <SelectItem value="MENSUAL">Mensual</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={cargando}>Cancelar</Button>
          <Button
            className="flex-[2] bg-gradient-to-r from-primary to-accent text-primary-foreground"
            onClick={() => onGuardar(descripcion.trim(), periodo)}
            disabled={cargando}
          >
            {cargando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
            Guardar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function StatChip({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: 'primary' | 'blue' | 'violet' | 'green' }) {
  const colors = {
    primary: 'bg-primary/10 text-primary',
    blue: 'bg-blue-500/10 text-blue-500',
    violet: 'bg-violet-500/10 text-violet-500',
    green: 'bg-green-500/10 text-green-500',
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-border bg-card/40 backdrop-blur-sm p-3 flex items-center gap-2"
    >
      <div className={cn('h-8 w-8 rounded-lg flex items-center justify-center', colors[color])}>{icon}</div>
      <div>
        <p className="font-display text-xl font-bold leading-none">{value}</p>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1">{label}</p>
      </div>
    </motion.div>
  )
}
