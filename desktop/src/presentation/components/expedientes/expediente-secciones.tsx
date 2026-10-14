// ===================================================================
// COMPONENTES: Secciones editables del expediente de obra
// ===================================================================
// Secciones cronológicas que cada objeto de obra va completando.
// v1.36.0:
//   - SolicitudServicioSeccion ELIMINADA: la "Solicitud de Servicio"
//     es el mismo documento que la Solicitud de Oferta al constructor
//     (Fase 1, gestionada en solicitudes-oferta-seccion.tsx).
//   - ContratoEjecucionSeccion: el contrato y sus valores ya NO se
//     duplican en el expediente — se muestran VINCULADOS al registro
//     del objeto de obra (constructor, Nº de contrato, valor total
//     contratado con suplementos y plazo). Aquí solo se registran la
//     fecha de firma y el documento anexo (PDF o foto).
// ===================================================================

'use client'

import { useState } from 'react'
import {
  FileText, Loader2, Save, X, FileCheck2,
  ExternalLink, Building2, Eye, Link2, Landmark, CalendarRange, Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  useGuardarContrato,
  type ExpedienteItem,
} from '@/presentation/viewmodels/expedientes.viewmodel'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { VisorAdjuntos, adivinarMimeType } from '@/presentation/components/compartidos/visor-adjunto'
import { SelectorArchivo } from '@/presentation/components/compartidos/selector-archivo'
import { toast } from 'sonner'
import { formatFechaUTC } from '@/lib/format'

// === Helper de formato monetario ===
export function formatCUP(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

// ===================================================================
// Sección: Contrato de Ejecución de Obra (Fase 2 — Contratación)
// ===================================================================

/** Valores del contrato VINCULADOS al registro del objeto de obra. */
export interface ValoresContratoObjeto {
  constructorContratado: string
  numeroContrato: string
  constructorNit?: string | null
  /** Contrato inicial (CUP), según el registro del objeto. */
  valorContratoInicial: number | null
  /** Suma de los suplementos registrados en el objeto. */
  suplementos: number
  /** Contrato inicial + suplementos. null si falta el inicial. */
  valorTotalContratado: number | null
  /** Plazo del objeto (cronograma registrado en su detalle). */
  fechaInicio: string | null
  fechaFin: string | null
}

/** Panel con los datos del contrato tal como están registrados en el
 *  objeto de obra: la única fuente de verdad (no se duplican aquí). */
function PanelVinculadoObjeto({ valores }: { valores: ValoresContratoObjeto }) {
  return (
    <div className="rounded-md bg-violet-500/10 border border-violet-500/20 px-3 py-2.5 space-y-2">
      <div className="flex items-center gap-1.5">
        <Link2 className="h-3.5 w-3.5 text-violet-500" />
        <p className="text-[10px] uppercase text-muted-foreground font-semibold">
          Vinculado al registro del objeto de obra — misma información, sin duplicar
        </p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5">
        <div>
          <p className="text-[9px] uppercase text-muted-foreground/80 font-semibold flex items-center gap-1">
            <Building2 className="h-2.5 w-2.5" /> Constructor
          </p>
          <p className="text-xs font-medium truncate" title={valores.constructorContratado}>
            {valores.constructorContratado}
            {valores.constructorNit ? (
              <span className="text-muted-foreground font-mono ml-1">· NIT {valores.constructorNit}</span>
            ) : null}
          </p>
        </div>
        <div>
          <p className="text-[9px] uppercase text-muted-foreground/80 font-semibold flex items-center gap-1">
            <Landmark className="h-2.5 w-2.5" /> Contrato
          </p>
          <p className="text-xs font-medium font-mono truncate">Nº {valores.numeroContrato}</p>
        </div>
        <div>
          <p className="text-[9px] uppercase text-muted-foreground/80 font-semibold flex items-center gap-1">
            <Wallet className="h-2.5 w-2.5" /> Valor total contratado
          </p>
          <p className="text-xs font-mono font-bold text-violet-600 dark:text-violet-400">
            {formatCUP(valores.valorTotalContratado)}
            {valores.suplementos > 0 && (
              <span
                className="ml-1 text-[9px] font-normal text-muted-foreground"
                title={`Inicial ${formatCUP(valores.valorContratoInicial)} + suplementos ${formatCUP(valores.suplementos)}`}
              >
                (incluye supl.)
              </span>
            )}
          </p>
        </div>
        <div>
          <p className="text-[9px] uppercase text-muted-foreground/80 font-semibold flex items-center gap-1">
            <CalendarRange className="h-2.5 w-2.5" /> Inicio del plazo
          </p>
          <p className="text-xs font-mono">{valores.fechaInicio ? formatFechaUTC(valores.fechaInicio) : '—'}</p>
        </div>
        <div>
          <p className="text-[9px] uppercase text-muted-foreground/80 font-semibold flex items-center gap-1">
            <CalendarRange className="h-2.5 w-2.5" /> Fin del plazo
          </p>
          <p className="text-xs font-mono">{valores.fechaFin ? formatFechaUTC(valores.fechaFin) : '—'}</p>
        </div>
      </div>
      <p className="text-[9px] text-muted-foreground/70 italic">
        Valor y plazo provienen del objeto de obra; cualquier cambio se hace en su registro
        (módulo Obras) y se refleja aquí automáticamente.
      </p>
    </div>
  )
}

export function ContratoEjecucionSeccion({
  expediente,
  valores,
}: {
  expediente: ExpedienteItem
  /** Valores vinculados del objeto de obra (fuente de verdad). */
  valores?: ValoresContratoObjeto
}) {
  const { offline } = usePuedeEscribir()
  const guardar = useGuardarContrato()
  const [editando, setEditando] = useState(false)
  // Visor in-app del contrato firmado
  const [verDoc, setVerDoc] = useState(false)

  const [fechaFirma, setFechaFirma] = useState(
    expediente.conFechaFirma ? expediente.conFechaFirma.split('T')[0] : '',
  )
  const [archivo, setArchivo] = useState<File | null>(null)
  // v1.44.0: progreso porcentual de la subida del contrato (XHR)
  const [progreso, setProgreso] = useState(0)

  const handleGuardar = async () => {
    try {
      if (archivo) setProgreso(1)
      await guardar.mutateAsync({
        expedienteId: expediente.id,
        fechaFirma: fechaFirma || null,
        archivo,
        onProgreso: setProgreso,
      })
      toast.success('Contrato guardado correctamente')
      setEditando(false)
      setArchivo(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al guardar')
    } finally {
      setProgreso(0)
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
          {valores ? <PanelVinculadoObjeto valores={valores} /> : (
            <p className="text-xs text-muted-foreground">
              Cargando valores vinculados del objeto de obra...
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Fecha de firma</p>
              <p className="text-sm font-mono">
                {formatFechaUTC(expediente.conFechaFirma)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Documento anexo</p>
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
        {valores ? <PanelVinculadoObjeto valores={valores} /> : (
          <p className="text-xs text-muted-foreground">
            Cargando valores vinculados del objeto de obra...
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="con-fecha">Fecha de firma</Label>
            <Input id="con-fecha" type="date" value={fechaFirma} onChange={(e) => setFechaFirma(e.target.value)} />
          </div>
          <div className="space-y-2 sm:col-span-1">
            <Label>Contrato firmado (PDF o Foto)</Label>
            {/* v1.44.0: selector moderno con progreso porcentual */}
            <SelectorArchivo
              idHtml="con-archivo"
              archivo={archivo}
              onArchivoChange={setArchivo}
              subiendo={guardar.isPending && !!archivo}
              progreso={progreso}
              etiqueta="Contrato firmado"
            />
          </div>
        </div>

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

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          onClick={handleGuardar}
          disabled={guardar.isPending}
        >
          {guardar.isPending ? (
            <>
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              {archivo ? `Subiendo… ${progreso}%` : 'Guardando…'}
            </>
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
