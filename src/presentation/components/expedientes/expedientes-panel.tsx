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
  FileText, ScrollText, type LucideIcon,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useObras } from '@/presentation/viewmodels/obras.viewmodel'
import { useObjetosObra } from '@/presentation/viewmodels/objetos.viewmodel'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { CartasLimitesPanel } from '@/presentation/components/obras/cartas-limites-panel'
import { GradientText } from '@/presentation/components/ui-futurista'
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
              ABIERTO
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* === Timeline de secciones del expediente === */}
      <div className="space-y-3">
        {SECCIONES_EXPEDIENTE.map((seccion, idx) => {
          const Icon = seccion.icon
          const activa = seccionActiva === seccion.id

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
                  {/* Número de paso */}
                  <div className={cn(
                    'h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0',
                    seccion.color,
                  )}>
                    <Icon className="h-5 w-5" />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-muted-foreground">
                        Paso {seccion.numero}
                      </span>
                    </div>
                    <p className="font-medium text-sm truncate">{seccion.label}</p>
                    <p className="text-[10px] text-muted-foreground/70 truncate">
                      {seccion.descripcion}
                    </p>
                  </div>

                  {/* Chevron */}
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
                        {seccion.id === 'solicitud-servicio' && (
                          <SolicitudServicioSeccion objetoId={objetoId} />
                        )}
                        {seccion.id === 'contrato-ejecucion' && (
                          <ContratoEjecucionSeccion objetoId={objetoId} />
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
    </motion.div>
  )
}

// ===================================================================
// Sección: Solicitud de Servicio (placeholder - enriquecer después)
// ===================================================================

function SolicitudServicioSeccion({ objetoId }: { objetoId: string }) {
  void objetoId // se usará en próximas interacciones
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-4">
        <div className="flex items-center gap-2 mb-2">
          <ClipboardList className="h-4 w-4 text-blue-500" />
          <h4 className="font-medium text-sm text-blue-500">Solicitud de Servicio</h4>
        </div>
        <p className="text-xs text-muted-foreground">
          En esta sección el inversionista le solicita al constructor la respuesta
          de su aceptación para ejecutar la obra. Se presenta el alcance de los
          trabajos y la descripción a ejecutar.
        </p>
      </div>
      <div className="text-center py-6">
        <p className="text-sm text-muted-foreground">
          📋 En próximas interacciones se añadirá:
        </p>
        <ul className="text-xs text-muted-foreground/70 mt-2 space-y-1 text-left max-w-md mx-auto">
          <li>• Formulario de solicitud con alcance y descripción</li>
          <li>• Subida de documento (PDF/Foto) vía Cloudinary</li>
          <li>• Respuesta de aceptación del constructor</li>
          <li>• Fecha de solicitud y fecha de respuesta</li>
        </ul>
      </div>
    </div>
  )
}

// ===================================================================
// Sección: Contrato de Ejecución de Obra (placeholder - enriquecer después)
// ===================================================================

function ContratoEjecucionSeccion({ objetoId }: { objetoId: string }) {
  void objetoId
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-violet-500/20 bg-violet-500/5 p-4">
        <div className="flex items-center gap-2 mb-2">
          <FileText className="h-4 w-4 text-violet-500" />
          <h4 className="font-medium text-sm text-violet-500">Contrato de Ejecución de Obra</h4>
        </div>
        <p className="text-xs text-muted-foreground">
          Contrato presentado por el constructor luego de su aceptación de la
          solicitud de servicio.
        </p>
      </div>
      <div className="text-center py-6">
        <p className="text-sm text-muted-foreground">
          📄 En próximas interacciones se añadirá:
        </p>
        <ul className="text-xs text-muted-foreground/70 mt-2 space-y-1 text-left max-w-md mx-auto">
          <li>• Subida del contrato firmado (PDF) vía Cloudinary</li>
          <li>• Datos del contrato (fecha, valor, plazo)</li>
          <li>• Vinculación con los datos del objeto (constructor, NIT)</li>
          <li>• Suplementos contractuales</li>
        </ul>
      </div>
    </div>
  )
}
