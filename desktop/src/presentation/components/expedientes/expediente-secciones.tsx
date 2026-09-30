// ===================================================================
// COMPONENTES: Secciones editables del expediente de obra
// ===================================================================
// Secciones cronológicas que cada objeto de obra va completando:
//   - SolicitudServicioSeccion: Solicitud de Servicio (paso 1)
//   - ContratoEjecucionSeccion: Contrato de Ejecución (paso 2)
// Extraídas de expedientes-panel.tsx para ser reutilizadas por la
// pantalla de expediente detallado (expediente-detallado-screen.tsx).
// ===================================================================

'use client'

import { useState } from 'react'
import {
  ClipboardList, FileText, Loader2, Save, X, FileCheck2,
  ExternalLink, Building2, Eye,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  useGuardarSolicitud,
  useGuardarContrato,
  type ExpedienteItem,
} from '@/presentation/viewmodels/expedientes.viewmodel'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { VisorAdjuntos, adivinarMimeType } from '@/presentation/components/compartidos/visor-adjunto'
import { toast } from 'sonner'
import { formatFechaLargaUTC, formatFechaUTC } from '@/lib/format'

// === Helper de formato monetario ===
export function formatCUP(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

// ===================================================================
// Sección: Solicitud de Servicio (Paso 1)
// ===================================================================

export function SolicitudServicioSeccion({ expediente }: { expediente: ExpedienteItem }) {
  const { offline } = usePuedeEscribir()
  const guardar = useGuardarSolicitud()
  const [editando, setEditando] = useState(false)
  // Visor in-app del documento de la solicitud
  const [verDoc, setVerDoc] = useState(false)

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
                {formatFechaLargaUTC(expediente.solFechaSolicitud)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Documento</p>
              {expediente.solDocUrl ? (
                <div className="flex items-center gap-1">
                  <a href={expediente.solDocUrl} target="_blank" rel="noopener noreferrer"
                    className="text-sm text-blue-500 hover:underline flex items-center gap-1">
                    <FileCheck2 className="h-3.5 w-3.5" />
                    {expediente.solDocNombre ?? 'Ver documento'}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setVerDoc(true)}
                    title="Ver en la aplicación"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                </div>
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

        {/* Visor in-app del documento (PDF o imagen) */}
        <VisorAdjuntos
          adjuntos={[
            {
              id: expediente.id + '-sol',
              url: expediente.solDocUrl!,
              nombre: expediente.solDocNombre ?? 'Solicitud de servicio',
              mimeType: adivinarMimeType(expediente.solDocNombre ?? expediente.solDocUrl!),
            },
          ]}
          indice={verDoc ? 0 : null}
          onIndiceChange={(i) => setVerDoc(i !== null)}
        />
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
            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
              Documento actual:
              <a href={expediente.solDocUrl} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">{expediente.solDocNombre ?? 'Ver'}</a>
              <button
                type="button"
                className="inline-flex text-blue-500 hover:text-blue-400"
                onClick={() => setVerDoc(true)}
                title="Ver en la aplicación"
              >
                <Eye className="h-3 w-3" />
              </button>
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

      {/* Visor in-app del documento (PDF o imagen) */}
      <VisorAdjuntos
        adjuntos={[
          {
            id: expediente.id + '-sol',
            url: expediente.solDocUrl!,
            nombre: expediente.solDocNombre ?? 'Solicitud de servicio',
            mimeType: adivinarMimeType(expediente.solDocNombre ?? expediente.solDocUrl!),
          },
        ]}
        indice={verDoc ? 0 : null}
        onIndiceChange={(i) => setVerDoc(i !== null)}
      />
    </div>
  )
}

// ===================================================================
// Sección: Contrato de Ejecución de Obra (Paso 2)
// ===================================================================

export function ContratoEjecucionSeccion({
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
  // Visor in-app del contrato firmado
  const [verDoc, setVerDoc] = useState(false)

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
                {formatFechaUTC(expediente.conFechaFirma)}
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
                {formatFechaUTC(expediente.conFechaInicio)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Fecha de fin</p>
              <p className="text-sm font-mono">
                {formatFechaUTC(expediente.conFechaFin)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Documento</p>
              {expediente.conDocUrl ? (
                <div className="flex items-center gap-1">
                  <a href={expediente.conDocUrl} target="_blank" rel="noopener noreferrer"
                    className="text-sm text-violet-500 hover:underline flex items-center gap-1">
                    <FileCheck2 className="h-3.5 w-3.5" />
                    {expediente.conDocNombre ?? 'Ver contrato'}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setVerDoc(true)}
                    title="Ver en la aplicación"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </Button>
                </div>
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

        {/* Visor in-app del contrato (PDF o imagen) */}
        <VisorAdjuntos
          adjuntos={[
            {
              id: expediente.id + '-con',
              url: expediente.conDocUrl!,
              nombre: expediente.conDocNombre ?? 'Contrato de ejecución',
              mimeType: adivinarMimeType(expediente.conDocNombre ?? expediente.conDocUrl!),
            },
          ]}
          indice={verDoc ? 0 : null}
          onIndiceChange={(i) => setVerDoc(i !== null)}
        />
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
            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
              Documento actual:
              <a href={expediente.conDocUrl} target="_blank" rel="noopener noreferrer" className="text-violet-500 hover:underline">{expediente.conDocNombre ?? 'Ver'}</a>
              <button
                type="button"
                className="inline-flex text-violet-500 hover:text-violet-400"
                onClick={() => setVerDoc(true)}
                title="Ver en la aplicación"
              >
                <Eye className="h-3 w-3" />
              </button>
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

      {/* Visor in-app del contrato (PDF o imagen) */}
      <VisorAdjuntos
        adjuntos={[
          {
            id: expediente.id + '-con',
            url: expediente.conDocUrl!,
            nombre: expediente.conDocNombre ?? 'Contrato de ejecución',
            mimeType: adivinarMimeType(expediente.conDocNombre ?? expediente.conDocUrl!),
          },
        ]}
        indice={verDoc ? 0 : null}
        onIndiceChange={(i) => setVerDoc(i !== null)}
      />
    </div>
  )
}
