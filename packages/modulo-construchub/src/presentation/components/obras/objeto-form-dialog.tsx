// ===================================================================
// COMPONENTE: Formulario de Objeto de Obra (crear/editar)
// ===================================================================
// Modal con los campos:
//   - Datos básicos: Nombre, Constructor contratado, Número de contrato
//   - Valores y Suplementos (en CUP) con separadores de miles:
//       * Valor Contrato Inicial
//       * Suplemento 1, 2, 3, 4
//
// El componente interno se remonta con key cuando se abre, lo que
// reinicia los valores del formulario sin usar setState en effect.
// ===================================================================

'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Separator } from '../../../components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select'
import { Loader2, HardHat, Building2 } from 'lucide-react'
import { useConfiguracionPorTipo } from '../../viewmodels/configuracion.viewmodel'

interface ValoresFinancierosInput {
  valorContratoInicial?: number | null
  suplemento1?: number | null
  suplemento2?: number | null
  suplemento3?: number | null
  suplemento4?: number | null
}

interface ObjetoFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGuardar: (input: {
    nombre: string
    constructorContratado: string
    numeroContrato: string
    constructorNit?: string | null
    entidadInversionistaNombre?: string | null
    entidadInversionistaNit?: string | null
    valoresFinancieros: ValoresFinancierosInput
  }) => Promise<void>
  cargando: boolean
  objetoInicial?: {
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
    constructorNit?: string | null
    entidadInversionistaNombre?: string | null
    entidadInversionistaNit?: string | null
    valorContratoInicial?: number | null
    suplemento1?: number | null
    suplemento2?: number | null
    suplemento3?: number | null
    suplemento4?: number | null
  } | null
  contexto?: {
    nombreObra: string
    ejercicioAnio: number | null
  } | null
}

// === Helpers para formato de miles ===

/**
 * Formatea un número con separadores de miles mientras se escribe.
 * Ej: 3500000 → "3,500,000"
 * Permite decimales con punto.
 */
function formatWithThousands(numStr: string): string {
  // Si está vacío, devolver vacío
  if (!numStr) return ''
  // Si empieza con punto, devolver vacío (no permitir .5 al inicio)
  if (numStr === '.') return ''
  // Separar parte entera y decimal
  const parts = numStr.split('.')
  let intPart = parts[0]
  const decPart = parts.length > 1 ? '.' + parts[1] : ''

  // Remover ceros iniciales innecesarios (excepto si es solo "0")
  intPart = intPart.replace(/^0+(?=\d)/, '')

  // Añadir separadores de miles a la parte entera
  intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')

  return intPart + decPart
}

/**
 * Convierte un string con separadores de miles a número.
 * Ej: "3,500,000" → 3500000
 */
function parseFormatted(str: string): number | null {
  if (!str || str.trim() === '') return null
  // Remover comas y espacios
  const limpio = str.replace(/[,\s]/g, '')
  const num = parseFloat(limpio)
  return Number.isNaN(num) ? null : num
}

/**
 * Inicializa un valor desde props formateado con miles.
 */
function initValue(v?: number | null): string {
  if (v === null || v === undefined) return ''
  return formatWithThousands(String(v))
}

export function ObjetoFormDialog(props: ObjetoFormDialogProps) {
  const { open, onOpenChange } = props
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {open && (
          <ObjetoFormContent
            key={`objeto-${props.objetoInicial?.id ?? 'new'}`}
            {...props}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function ObjetoFormContent({
  onGuardar,
  cargando,
  objetoInicial,
  contexto,
  onOpenChange,
}: ObjetoFormDialogProps) {
  // === Inicialización directa desde props (sin useEffect) ===
  const [nombre, setNombre] = useState(objetoInicial?.nombre ?? '')
  const [constructorContratado, setConstructorContratado] = useState(
    objetoInicial?.constructorContratado ?? '',
  )
  const [constructorNit, setConstructorNit] = useState(objetoInicial?.constructorNit ?? '')
  const [entidadInversionistaNombre, setEntidadInversionistaNombre] = useState(
    objetoInicial?.entidadInversionistaNombre ?? '',
  )
  const [entidadInversionistaNit, setEntidadInversionistaNit] = useState(
    objetoInicial?.entidadInversionistaNit ?? '',
  )
  const [numeroContrato, setNumeroContrato] = useState(
    objetoInicial?.numeroContrato ?? '',
  )

  // Cargar listas desde configuración
  const { data: constructores = [] } = useConfiguracionPorTipo('CONSTRUCTOR')
  const { data: entidadesInversionistas = [] } = useConfiguracionPorTipo('ENTIDAD_INVERSIONISTA')

  // Cuando se selecciona un constructor del dropdown, autocompletar nombre + NIT
  const handleConstructorChange = (id: string) => {
    const constructor = constructores.find((c) => c.id === id)
    if (constructor) {
      setConstructorContratado(constructor.nombre)
      setConstructorNit(constructor.nit ?? '')
    } else {
      setConstructorContratado(id) // fallback: usar como texto libre
    }
  }

  // Determinar el valor actual del Select (si el constructor coincide con uno configurado)
  const constructorSeleccionadoId = constructores.find(
    (c) => c.nombre === constructorContratado,
  )?.id ?? ''

  // Cuando se selecciona una entidad inversionista del dropdown, autocompletar nombre + NIT
  const handleEntidadChange = (id: string) => {
    const entidad = entidadesInversionistas.find((e) => e.id === id)
    if (entidad) {
      setEntidadInversionistaNombre(entidad.nombre)
      setEntidadInversionistaNit(entidad.nit ?? '')
    } else {
      setEntidadInversionistaNombre(id) // fallback: usar como texto libre
    }
  }

  // Determinar el valor actual del Select de entidad (si coincide con una configurada)
  const entidadSeleccionadaId = entidadesInversionistas.find(
    (e) => e.nombre === entidadInversionistaNombre,
  )?.id ?? ''

  // Campos financieros: string formateado con separadores de miles.
  const [valorContratoInicial, setValorContratoInicial] = useState(
    initValue(objetoInicial?.valorContratoInicial),
  )
  const [suplemento1, setSuplemento1] = useState(initValue(objetoInicial?.suplemento1))
  const [suplemento2, setSuplemento2] = useState(initValue(objetoInicial?.suplemento2))
  const [suplemento3, setSuplemento3] = useState(initValue(objetoInicial?.suplemento3))
  const [suplemento4, setSuplemento4] = useState(initValue(objetoInicial?.suplemento4))

  // Handler para inputs numéricos con formato de miles.
  const handleNumChange = (setter: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    // Permitir solo dígitos, comas y punto decimal
    let val = e.target.value.replace(/[^\d.,]/g, '')
    // Formatear con separadores de miles
    val = formatWithThousands(val)
    setter(val)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await onGuardar({
      nombre: nombre.trim(),
      constructorContratado: constructorContratado.trim(),
      numeroContrato: numeroContrato.trim(),
      constructorNit: constructorNit.trim() || null,
      entidadInversionistaNombre: entidadInversionistaNombre.trim() || null,
      entidadInversionistaNit: entidadInversionistaNit.trim() || null,
      valoresFinancieros: {
        valorContratoInicial: parseFormatted(valorContratoInicial),
        suplemento1: parseFormatted(suplemento1),
        suplemento2: parseFormatted(suplemento2),
        suplemento3: parseFormatted(suplemento3),
        suplemento4: parseFormatted(suplemento4),
      },
    })
  }

  const esValido =
    nombre.trim().length >= 3 &&
    constructorContratado.trim().length >= 3 &&
    numeroContrato.trim().length >= 1

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {objetoInicial ? 'Editar objeto de obra' : 'Nuevo objeto de obra'}
        </DialogTitle>
        <DialogDescription>
          {contexto && (
            <>
              Obra: <strong>{contexto.nombreObra}</strong>
              {contexto.ejercicioAnio && (
                <> · Ejercicio: <strong>{contexto.ejercicioAnio}</strong></>
              )}
              <br />
            </>
          )}
          {objetoInicial
            ? 'Modifique los datos del objeto. Los cambios se aplican solo al ejercicio activo.'
            : 'El objeto se asociará al ejercicio contable activo actualmente.'}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-5 py-2">
        {/* === Sección: Datos básicos === */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            Datos básicos
          </h3>
          <div className="space-y-2">
            <Label htmlFor="objeto-nombre">Nombre del objeto *</Label>
            <Input
              id="objeto-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Remodelación piscina, Construcción ala norte..."
              autoFocus
              required
            />
          </div>

          {/* Constructor contratado: dropdown de configuración + NIT autocompletado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2 min-w-0">
              <Label htmlFor="objeto-constructor" className="flex items-center gap-1.5">
                <HardHat className="h-3.5 w-3.5" />
                Constructor contratado *
              </Label>
              {constructores.length > 0 ? (
                <Select
                  value={constructorSeleccionadoId}
                  onValueChange={handleConstructorChange}
                >
                  <SelectTrigger id="objeto-constructor" className="w-full">
                    <SelectValue placeholder="Seleccionar constructor..." />
                  </SelectTrigger>
                  <SelectContent>
                    {constructores.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        <div className="flex flex-col min-w-0 max-w-full">
                          <span className="truncate">{c.nombre}</span>
                          {c.nit && (
                            <span className="text-[10px] text-muted-foreground truncate">
                              NIT: {c.nit}
                            </span>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id="objeto-constructor"
                  value={constructorContratado}
                  onChange={(e) => setConstructorContratado(e.target.value)}
                  placeholder="No hay constructores en configuración. Escriba manualmente."
                  required
                />
              )}
              <p className="text-[10px] text-muted-foreground">
                Seleccione de la lista configurada o escriba manualmente si no existe.
              </p>
            </div>
            <div className="space-y-2 min-w-0">
              <Label htmlFor="objeto-constructor-nit">
                NIT del constructor
                {constructorSeleccionadoId && constructorNit && (
                  <span className="ml-1.5 text-[10px] text-primary font-normal">(autocompletado)</span>
                )}
              </Label>
              <Input
                id="objeto-constructor-nit"
                value={constructorNit}
                onChange={(e) => setConstructorNit(e.target.value)}
                placeholder="Ej. 12345678901"
                readOnly={!!constructorSeleccionadoId && !!constructorNit}
                className={constructorSeleccionadoId && constructorNit ? 'bg-muted/30 text-muted-foreground' : ''}
              />
            </div>
          </div>

          {/* Entidad inversionista (dropdown de configuración + NIT autocompletado) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2 min-w-0">
              <Label htmlFor="objeto-entidad-nombre" className="flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5" />
                Entidad inversionista
              </Label>
              <Select
                value={entidadSeleccionadaId}
                onValueChange={handleEntidadChange}
              >
                <SelectTrigger id="objeto-entidad-nombre" className="w-full">
                  <SelectValue placeholder={
                    entidadesInversionistas.length === 0
                      ? 'No hay entidades configuradas'
                      : 'Seleccionar entidad...'
                  } />
                </SelectTrigger>
                <SelectContent>
                  {entidadesInversionistas.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-muted-foreground">
                      Configure entidades en Configuración · Listas
                    </div>
                  ) : (
                    entidadesInversionistas.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        <div className="flex flex-col min-w-0 max-w-full">
                          <span className="truncate">{e.nombre}</span>
                          {e.nit && (
                            <span className="text-[10px] text-muted-foreground truncate">
                              NIT: {e.nit}
                            </span>
                          )}
                        </div>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              <p className="text-[10px] text-muted-foreground">
                {entidadesInversionistas.length === 0
                  ? 'Configure entidades en Configuración · Listas para usar este campo.'
                  : 'Al seleccionar, se autocompleta el NIT.'}
              </p>
            </div>
            <div className="space-y-2 min-w-0">
              <Label htmlFor="objeto-entidad-nit">
                NIT entidad inversionista
                {entidadSeleccionadaId && entidadInversionistaNit && (
                  <span className="ml-1.5 text-[10px] text-primary font-normal">(autocompletado)</span>
                )}
              </Label>
              <Input
                id="objeto-entidad-nit"
                value={entidadInversionistaNit}
                onChange={(e) => setEntidadInversionistaNit(e.target.value)}
                placeholder="Ej. 98765432101"
                readOnly={!!entidadSeleccionadaId && !!entidadInversionistaNit}
                className={entidadSeleccionadaId && entidadInversionistaNit ? 'bg-muted/30 text-muted-foreground' : ''}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="objeto-contrato">Número de contrato *</Label>
            <Input
              id="objeto-contrato"
              value={numeroContrato}
              onChange={(e) => setNumeroContrato(e.target.value)}
              placeholder="Ej. C-2026-0123"
              required
            />
          </div>
        </div>

        <Separator />

        {/* === Sección: Valores y Suplementos (CUP) con separadores === */}
        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Valores y Suplementos (CUP)
            </h3>
            <p className="text-xs text-muted-foreground mt-1">
              Todos los valores son opcionales. Formato con separadores de miles.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="objeto-contrato-inicial">Valor Contrato Inicial</Label>
            <Input
              id="objeto-contrato-inicial"
              type="text"
              value={valorContratoInicial}
              onChange={handleNumChange(setValorContratoInicial)}
              placeholder="0.00"
              inputMode="decimal"
            />
            {valorContratoInicial && (
              <p className="text-xs text-primary font-mono">
                {parseFormatted(valorContratoInicial)?.toLocaleString('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CUP
              </p>
            )}
          </div>

          {/* Suplementos en grid 2 columnas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="objeto-sup1">Suplemento 1</Label>
              <Input
                id="objeto-sup1"
                type="text"
                value={suplemento1}
                onChange={handleNumChange(setSuplemento1)}
                placeholder="0.00"
                inputMode="decimal"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="objeto-sup2">Suplemento 2</Label>
              <Input
                id="objeto-sup2"
                type="text"
                value={suplemento2}
                onChange={handleNumChange(setSuplemento2)}
                placeholder="0.00"
                inputMode="decimal"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="objeto-sup3">Suplemento 3</Label>
              <Input
                id="objeto-sup3"
                type="text"
                value={suplemento3}
                onChange={handleNumChange(setSuplemento3)}
                placeholder="0.00"
                inputMode="decimal"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="objeto-sup4">Suplemento 4</Label>
              <Input
                id="objeto-sup4"
                type="text"
                value={suplemento4}
                onChange={handleNumChange(setSuplemento4)}
                placeholder="0.00"
                inputMode="decimal"
              />
            </div>
          </div>
        </div>
      </form>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={cargando}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={!esValido || cargando}
        >
          {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {objetoInicial ? 'Guardar cambios' : 'Crear objeto'}
        </Button>
      </DialogFooter>
    </>
  )
}
