// ===================================================================
// COMPONENTE: ExpedientesPanel — Módulo Expedientes de Obra
// ===================================================================
// Centraliza toda la documentación y registro de cada obra en orden
// cronológico. Cada objeto de obra tiene su expediente ultradetallado.
//
// Estructura actual:
//   1. Solicitud de Servicio — el inversionista solicita al constructor
//   2. Contrato de Ejecución de Obra — contrato del constructor
//   3. Cartas Límites por Especialidad — migradas del detalle de objeto
//
// En próximas interacciones se irán añadiendo más secciones.
//
// Funcionalidades:
//   - Selector de obra → objeto de obra
//   - Vista cronológica de documentos
//   - Subida de documentos (PDF/Foto) vía Cloudinary
//   - Cartas Límites por especialidad (gestión completa)
// ===================================================================

'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FolderOpen, Search, ChevronRight, HardHat, Building2,
  Calendar, AlertCircle, Loader2, ArrowLeft, ClipboardList,
  FileText, ScrollText, Save, Upload, Check, X, FileCheck2,
  ExternalLink, type LucideIcon,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useObras } from '@/presentation/viewmodels/obras.viewmodel'
import { useObjetosObra } from '@/presentation/viewmodels/objetos.viewmodel'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import {
  useExpedientePorObjeto,
  useGuardarSolicitud,
  useGuardarContrato,
  type ExpedienteItem,
} from '@/presentation/viewmodels/expedientes.viewmodel'
import { CartasLimitesPanel } from '@/presentation/components/obras/cartas-limites-panel'
import { GradientText } from '@/presentation/components/ui-futurista'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// === Helpers ===
function formatCUP(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

// === Secciones del expediente (en orden cronológico) ===
const SECCIONES_EXPEDIENTE: {
  id: string
  numero: number
  label: string
  descripcion: string
  icon: LucideIcon
  color: string
}[] = [
  {
    id: 'solicitud-servicio',
    numero: 1,
    label: 'Solicitud de Servicio',
    descripcion: 'El inversionista solicita al constructor la ejecución de la obra. Incluye alcance y descripción.',
    icon: ClipboardList,
    color: 'text-blue-500 bg-blue-500/10',
  },
  {
    id: 'contrato-ejecucion',
    numero: 2,
    label: 'Contrato de Ejecución de Obra',
    descripcion: 'Contrato presentado por el constructor tras aceptar la solicitud de servicio.',
    icon: FileText,
    color: 'text-violet-500 bg-violet-500/10',
  },
  {
    id: 'cartas-limites',
    numero: 3,
    label: 'Cartas Límites por Especialidad',
    descripcion: 'Documentos técnicos-normativos (NC 1134:2012) con el valor límite por especialidad.',
    icon: ScrollText,
    color: 'text-amber-500 bg-amber-500/10',
  },
]

export function ExpedientesPanel() {
  const { sesion } = useAuthViewModel()
  const { data: obras = [], isLoading: cargandoObras } = useObras()
  const [obraId, setObraId] = useState<string>('')
  const { data: objetos = [], isLoading: cargandoObjetos } = useObjetosObra(obraId || null)
  const [objetoId, setObjetoId] = useState<string>('')
  const [busqueda, setBusqueda] = useState('')

  const objetoSeleccionado = objetos.find((o) => o.id === objetoId)
  const obraSeleccionada = obras.find((o) => o.id === obraId)

  const objetosFiltrados = objetos.filter((o) => {
    if (!busqueda.trim()) return true
    const q = busqueda.toLowerCase()
    return (
      o.nombre.toLowerCase().includes(q) ||
      o.constructorContratado.toLowerCase().includes(q) ||
      o.numeroContrato.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* === Header === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-3"
      >
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
          <FolderOpen className="h-7 w-7 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Expedientes de <GradientText>Obra</GradientText>
          </h1>
          <p className="text-sm text-muted-foreground">
            Documentación y registro cronológico de cada obra
          </p>
        </div>
      </motion.div>

      {/* === Selector de obra + objeto === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        <Card className="glass border-border/50">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <FolderOpen className="h-3.5 w-3.5" />
              Seleccione el expediente
            </div>

            {/* Selector de obra */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                1. Obra
              </label>
              {cargandoObras ? (
                <div className="flex items-center gap-2 py-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">Cargando obras...</span>
                </div>
              ) : obras.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">
                  No hay obras registradas en el ejercicio activo.
                </p>
              ) : (
                <Select value={obraId} onValueChange={(v) => { setObraId(v); setObjetoId('') }}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Seleccionar obra..." />
                  </SelectTrigger>
                  <SelectContent>
                    {obras.map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        <div className="flex flex-col min-w-0 max-w-full">
                          <span className="truncate">{o.nombre}</span>
                          <span className="text-[10px] text-muted-foreground truncate">
                            {o.instalacionHotelera} · {o.totalObjetosEnEjercicio} objeto(s)
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Selector de objeto + búsqueda */}
            {obraId && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">
                  2. Objeto de obra
                </label>
                {cargandoObjetos ? (
                  <div className="flex items-center gap-2 py-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground">Cargando objetos...</span>
                  </div>
                ) : objetos.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-2">
                    No hay objetos en esta obra para el ejercicio activo.
                  </p>
                ) : (
                  <>
                    {objetos.length > 3 && (
                      <div className="relative mb-2">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          value={busqueda}
                          onChange={(e) => setBusqueda(e.target.value)}
                          placeholder="Buscar por nombre, constructor o contrato..."
                          className="pl-9"
                        />
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto">
                      {objetosFiltrados.map((o) => (
                        <button
                          key={o.id}
                          onClick={() => setObjetoId(o.id)}
                          className={cn(
                            'text-left rounded-lg border p-3 transition-colors',
                            objetoId === o.id
                              ? 'border-primary/50 bg-primary/10'
                              : 'border-border/50 hover:border-border hover:bg-muted/30',
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-sm truncate">{o.nombre}</p>
                              <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                                {o.constructorContratado} · {o.numeroContrato}
                              </p>
                              {o.valorContratoInicial !== null && (
                                <p className="text-[10px] text-muted-foreground/70 font-mono mt-0.5">
                                  {formatCUP(o.valorContratoInicial)}
                                </p>
                              )}
                            </div>
                            {objetoId === o.id && (
                              <Badge className="text-[10px] bg-primary/10 text-primary border-primary/20">
                                Seleccionado
                              </Badge>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* === Expediente del objeto seleccionado === */}
      {objetoId && objetoSeleccionado && obraSeleccionada ? (
        <ExpedienteObjeto
          objetoId={objetoId}
          nombreObjeto={objetoSeleccionado.nombre}
          nombreObra={obraSeleccionada.nombre}
          constructorContratado={objetoSeleccionado.constructorContratado}
          numeroContrato={objetoSeleccionado.numeroContrato}
        />
      ) : obraId && !objetoId ? (
        <Card className="border-dashed border-2 border-border glass">
          <CardContent className="p-8 text-center">
            <HardHat className="h-10 w-10 mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              Seleccione un objeto de obra para ver su expediente.
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

// ===================================================================
// Subcomponente: Expediente de un objeto específico
// ===================================================================

interface ExpedienteObjetoProps {
  objetoId: string
  nombreObjeto: string
  nombreObra: string
  constructorContratado: string
  numeroContrato: string
}

function ExpedienteObjeto({
  objetoId,
  nombreObjeto,
  nombreObra,
  constructorContratado,
  numeroContrato,
}: ExpedienteObjetoProps) {
  const [seccionActiva, setSeccionActiva] = useState<string | null>(null)
  // Cargar el expediente del objeto (se crea automáticamente si no existe)
  const { data: expediente, isLoading: cargandoExp } = useExpedientePorObjeto(objetoId)

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-4"
    >
      {/* === Breadcrumb del expediente === */}
      <Card className="glass border-primary/30">
        <CardContent className="p-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <FolderOpen className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-bold truncate">
                Expediente: {nombreObjeto}
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                {nombreObra} · {constructorContratado} · Contrato {numeroContrato}
              </p>
            </div>
            <Badge variant="outline" className="text-[10px] bg-green-500/10 text-green-500 border-green-500/20">
              {expediente?.estado ?? 'ABIERTO'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {cargandoExp ? (
        <Card className="glass">
          <CardContent className="py-8 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
            <p className="text-sm text-muted-foreground mt-2">Cargando expediente...</p>
          </CardContent>
        </Card>
      ) : (
        /* === Timeline de secciones del expediente === */
        <div className="space-y-3">
          {SECCIONES_EXPEDIENTE.map((seccion, idx) => {
            const Icon = seccion.icon
            const activa = seccionActiva === seccion.id

            // Badge de estado para cada sección
            let estadoSeccion: 'pendiente' | 'completo' | 'parcial' = 'pendiente'
            if (expediente && seccion.id === 'solicitud-servicio') {
              estadoSeccion = expediente.solFechaSolicitud ? 'completo' : 'pendiente'
            } else if (expediente && seccion.id === 'contrato-ejecucion') {
              estadoSeccion = expediente.conFechaFirma ? 'completo' : 'pendiente'
            }

            return (
              <motion.div
                key={seccion.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.05 }}
              >
                <Card className={cn(
                  'glass border-border/50 overflow-hidden',
                  activa && 'border-primary/40',
                )}>
                  {/* Header de la sección */}
                  <button
                    onClick={() => setSeccionActiva(activa ? null : seccion.id)}
                    className="w-full flex items-center gap-3 p-4 hover:bg-muted/20 transition-colors text-left"
                  >
                    <div className={cn(
                      'h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0',
                      seccion.color,
                    )}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-muted-foreground">
                          Paso {seccion.numero}
                        </span>
                        {estadoSeccion === 'completo' && (
                          <Badge className="text-[9px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
                            <Check className="h-2.5 w-2.5 mr-0.5" />
                            Completo
                          </Badge>
                        )}
                        {estadoSeccion === 'pendiente' && (
                          <Badge variant="outline" className="text-[9px] text-muted-foreground">
                            Pendiente
                          </Badge>
                        )}
                      </div>
                      <p className="font-medium text-sm truncate">{seccion.label}</p>
                      <p className="text-[10px] text-muted-foreground/70 truncate">
                        {seccion.descripcion}
                      </p>
                    </div>
                    <div className="text-muted-foreground flex-shrink-0">
                      {activa ? (
                        <ChevronRight className="h-5 w-5 rotate-90 transition-transform" />
                      ) : (
                        <ChevronRight className="h-5 w-5 transition-transform" />
                      )}
                    </div>
                  </button>

                  {/* Contenido expandible */}
                  <AnimatePresence initial={false}>
                    {activa && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden border-t border-border/30"
                      >
                        <div className="p-4 bg-muted/5">
                          {seccion.id === 'solicitud-servicio' && expediente && (
                            <SolicitudServicioSeccion expediente={expediente} />
                          )}
                          {seccion.id === 'contrato-ejecucion' && expediente && (
                            <ContratoEjecucionSeccion
                              expediente={expediente}
                              constructorContratado={constructorContratado}
                              numeroContrato={numeroContrato}
                            />
                          )}
                          {seccion.id === 'cartas-limites' && (
                            <CartasLimitesPanel
                              objetoObraId={objetoId}
                              nombreObjeto={nombreObjeto}
                              nombreObra={nombreObra}
                            />
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}

// ===================================================================
// Sección: Solicitud de Servicio
// ===================================================================

function SolicitudServicioSeccion({ expediente }: { expediente: ExpedienteItem }) {
  const { offline } = usePuedeEscribir()
  const guardar = useGuardarSolicitud()
  const [editando, setEditando] = useState(false)

  const [fechaSolicitud, setFechaSolicitud] = useState(
    expediente.solFechaSolicitud ? expediente.solFechaSolicitud.split('T')[0] : '',
  )
  const [alcanceTrabajos, setAlcanceTrabajos] = useState(expediente.solAlcanceTrabajos ?? '')
  const [descripcionObra, setDescripcionObra] = useState(expediente.solDescripcionObra ?? '')
  const [archivo, setArchivo] = useState<File | null>(null)

  const handleGuardar = async () => {
    try {
      await guardar.mutateAsync({
        expedienteId: expediente.id,
        fechaSolicitud: fechaSolicitud || null,
        alcanceTrabajos: alcanceTrabajos || null,
        descripcionObra: descripcionObra || null,
        archivo,
      })
      toast.success('Solicitud de servicio guardada')
      setEditando(false)
      setArchivo(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al guardar')
    }
  }

  // === Modo lectura ===
  if (!editando && expediente.solFechaSolicitud) {
    return (
      <div className="space-y-3">
        <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-4 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <ClipboardList className="h-4 w-4 text-blue-500" />
            <h4 className="font-medium text-sm text-blue-500">Solicitud de Servicio</h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Fecha de solicitud</p>
              <p className="text-sm font-mono">
                {new Date(expediente.solFechaSolicitud).toLocaleDateString('es-CU', { day: '2-digit', month: 'long', year: 'numeric' })}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Documento</p>
              {expediente.solDocUrl ? (
                <a href={expediente.solDocUrl} target="_blank" rel="noopener noreferrer"
                  className="text-sm text-blue-500 hover:underline flex items-center gap-1">
                  <FileCheck2 className="h-3.5 w-3.5" />
                  {expediente.solDocNombre ?? 'Ver documento'}
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <p className="text-sm text-muted-foreground">Sin documento</p>
              )}
            </div>
          </div>
          <div>
            <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Alcance de los trabajos</p>
            <p className="text-sm whitespace-pre-wrap">{expediente.solAlcanceTrabajos ?? '—'}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Descripción de la obra</p>
            <p className="text-sm whitespace-pre-wrap">{expediente.solDescripcionObra ?? '—'}</p>
          </div>
        </div>
        {!offline && (
          <Button size="sm" variant="outline" onClick={() => setEditando(true)}>
            <FileText className="h-3.5 w-3.5 mr-1.5" />
            Editar solicitud
          </Button>
        )}
      </div>
    )
  }

  // === Modo edición ===
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <ClipboardList className="h-4 w-4 text-blue-500" />
          <h4 className="font-medium text-sm text-blue-500">
            {expediente.solFechaSolicitud ? 'Editar Solicitud de Servicio' : 'Nueva Solicitud de Servicio'}
          </h4>
        </div>

        <div className="space-y-2">
          <Label htmlFor="sol-fecha">Fecha de solicitud</Label>
          <Input
            id="sol-fecha"
            type="date"
            value={fechaSolicitud}
            onChange={(e) => setFechaSolicitud(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="sol-alcance">Alcance de los trabajos</Label>
          <Textarea
            id="sol-alcance"
            value={alcanceTrabajos}
            onChange={(e) => setAlcanceTrabajos(e.target.value)}
            placeholder="Describa el alcance de los trabajos solicitados..."
            rows={3}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="sol-descripcion">Descripción de la obra a ejecutar</Label>
          <Textarea
            id="sol-descripcion"
            value={descripcionObra}
            onChange={(e) => setDescripcionObra(e.target.value)}
            placeholder="Descripción detallada de la obra..."
            rows={3}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="sol-archivo">Documento (PDF o Foto)</Label>
          <Input
            id="sol-archivo"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
          />
          {archivo && (
            <p className="text-[10px] text-muted-foreground">
              Archivo seleccionado: {archivo.name} ({(archivo.size / 1024).toFixed(0)} KB)
            </p>
          )}
          {expediente.solDocUrl && !archivo && (
            <p className="text-[10px] text-muted-foreground">
              Documento actual: <a href={expediente.solDocUrl} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">{expediente.solDocNombre ?? 'Ver'}</a>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          onClick={handleGuardar}
          disabled={guardar.isPending}
        >
          {guardar.isPending ? (
            <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Guardando...</>
          ) : (
            <><Save className="h-3.5 w-3.5 mr-1.5" /> Guardar solicitud</>
          )}
        </Button>
        {expediente.solFechaSolicitud && (
          <Button size="sm" variant="ghost" onClick={() => setEditando(false)}>
            <X className="h-3.5 w-3.5 mr-1" />
            Cancelar
          </Button>
        )}
      </div>
    </div>
  )
}

// ===================================================================
// Sección: Contrato de Ejecución de Obra
// ===================================================================

function ContratoEjecucionSeccion({
  expediente,
  constructorContratado,
  numeroContrato,
}: {
  expediente: ExpedienteItem
  constructorContratado: string
  numeroContrato: string
}) {
  const { offline } = usePuedeEscribir()
  const guardar = useGuardarContrato()
  const [editando, setEditando] = useState(false)

  const [fechaFirma, setFechaFirma] = useState(
    expediente.conFechaFirma ? expediente.conFechaFirma.split('T')[0] : '',
  )
  const [valorContrato, setValorContrato] = useState(
    expediente.conValorContrato ? String(expediente.conValorContrato) : '',
  )
  const [plazoEjecucion, setPlazoEjecucion] = useState(
    expediente.conPlazoEjecucion ? String(expediente.conPlazoEjecucion) : '',
  )
  const [fechaInicio, setFechaInicio] = useState(
    expediente.conFechaInicio ? expediente.conFechaInicio.split('T')[0] : '',
  )
  const [fechaFin, setFechaFin] = useState(
    expediente.conFechaFin ? expediente.conFechaFin.split('T')[0] : '',
  )
  const [archivo, setArchivo] = useState<File | null>(null)

  const handleGuardar = async () => {
    try {
      await guardar.mutateAsync({
        expedienteId: expediente.id,
        fechaFirma: fechaFirma || null,
        valorContrato: valorContrato || null,
        plazoEjecucion: plazoEjecucion || null,
        fechaInicio: fechaInicio || null,
        fechaFin: fechaFin || null,
        archivo,
      })
      toast.success('Contrato guardado correctamente')
      setEditando(false)
      setArchivo(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al guardar')
    }
  }

  // === Modo lectura ===
  if (!editando && expediente.conFechaFirma) {
    return (
      <div className="space-y-3">
        <div className="rounded-lg border border-violet-500/20 bg-violet-500/5 p-4 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <FileText className="h-4 w-4 text-violet-500" />
            <h4 className="font-medium text-sm text-violet-500">Contrato de Ejecución de Obra</h4>
          </div>

          {/* Datos vinculados del objeto de obra (no editables aquí) */}
          <div className="rounded-md bg-violet-500/10 border border-violet-500/20 px-3 py-2">
            <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-0.5">Vinculado al objeto</p>
            <div className="flex items-center gap-3 text-xs">
              <span><Building2 className="h-3 w-3 inline mr-1" />{constructorContratado}</span>
              <span className="text-muted-foreground">·</span>
              <span>Contrato {numeroContrato}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Fecha de firma</p>
              <p className="text-sm font-mono">
                {new Date(expediente.conFechaFirma).toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' })}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Valor del contrato</p>
              <p className="text-sm font-mono font-bold">
                {expediente.conValorContrato ? formatCUP(expediente.conValorContrato) : '—'}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Plazo (días)</p>
              <p className="text-sm font-mono">{expediente.conPlazoEjecucion ?? '—'}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Fecha de inicio</p>
              <p className="text-sm font-mono">
                {expediente.conFechaInicio ? new Date(expediente.conFechaInicio).toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Fecha de fin</p>
              <p className="text-sm font-mono">
                {expediente.conFechaFin ? new Date(expediente.conFechaFin).toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Documento</p>
              {expediente.conDocUrl ? (
                <a href={expediente.conDocUrl} target="_blank" rel="noopener noreferrer"
                  className="text-sm text-violet-500 hover:underline flex items-center gap-1">
                  <FileCheck2 className="h-3.5 w-3.5" />
                  {expediente.conDocNombre ?? 'Ver contrato'}
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <p className="text-sm text-muted-foreground">Sin documento</p>
              )}
            </div>
          </div>
        </div>
        {!offline && (
          <Button size="sm" variant="outline" onClick={() => setEditando(true)}>
            <FileText className="h-3.5 w-3.5 mr-1.5" />
            Editar contrato
          </Button>
        )}
      </div>
    )
  }

  // === Modo edición ===
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-violet-500/20 bg-violet-500/5 p-4 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <FileText className="h-4 w-4 text-violet-500" />
          <h4 className="font-medium text-sm text-violet-500">
            {expediente.conFechaFirma ? 'Editar Contrato' : 'Nuevo Contrato de Ejecución'}
          </h4>
        </div>

        {/* Datos vinculados (no editables, vienen del objeto de obra) */}
        <div className="rounded-md bg-violet-500/10 border border-violet-500/20 px-3 py-2">
          <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-0.5">
            Constructor y contrato (vinculados al objeto de obra)
          </p>
          <div className="flex items-center gap-3 text-xs">
            <span><Building2 className="h-3 w-3 inline mr-1" />{constructorContratado}</span>
            <span className="text-muted-foreground">·</span>
            <span>Contrato {numeroContrato}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="con-fecha">Fecha de firma</Label>
            <Input id="con-fecha" type="date" value={fechaFirma} onChange={(e) => setFechaFirma(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="con-valor">Valor del contrato (CUP)</Label>
            <Input
              id="con-valor"
              type="number"
              value={valorContrato}
              onChange={(e) => setValorContrato(e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="con-plazo">Plazo de ejecución (días)</Label>
            <Input
              id="con-plazo"
              type="number"
              value={plazoEjecucion}
              onChange={(e) => setPlazoEjecucion(e.target.value)}
              placeholder="Ej: 90"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="con-inicio">Fecha de inicio</Label>
            <Input id="con-inicio" type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="con-fin">Fecha prevista de fin</Label>
            <Input id="con-fin" type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="con-archivo">Contrato firmado (PDF o Foto)</Label>
          <Input
            id="con-archivo"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
          />
          {archivo && (
            <p className="text-[10px] text-muted-foreground">
              Archivo seleccionado: {archivo.name} ({(archivo.size / 1024).toFixed(0)} KB)
            </p>
          )}
          {expediente.conDocUrl && !archivo && (
            <p className="text-[10px] text-muted-foreground">
              Documento actual: <a href={expediente.conDocUrl} target="_blank" rel="noopener noreferrer" className="text-violet-500 hover:underline">{expediente.conDocNombre ?? 'Ver'}</a>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          onClick={handleGuardar}
          disabled={guardar.isPending}
        >
          {guardar.isPending ? (
            <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Guardando...</>
          ) : (
            <><Save className="h-3.5 w-3.5 mr-1.5" /> Guardar contrato</>
          )}
        </Button>
        {expediente.conFechaFirma && (
          <Button size="sm" variant="ghost" onClick={() => setEditando(false)}>
            <X className="h-3.5 w-3.5 mr-1" />
            Cancelar
          </Button>
        )}
      </div>
    </div>
  )
}
