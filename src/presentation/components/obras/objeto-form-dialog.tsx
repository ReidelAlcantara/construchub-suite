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
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Loader2 } from 'lucide-react'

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
    valoresFinancieros: ValoresFinancierosInput
  }) => Promise<void>
  cargando: boolean
  objetoInicial?: {
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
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
  const [numeroContrato, setNumeroContrato] = useState(
    objetoInicial?.numeroContrato ?? '',
  )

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
          <div className="space-y-2">
            <Label htmlFor="objeto-constructor">Constructor contratado *</Label>
            <Input
              id="objeto-constructor"
              value={constructorContratado}
              onChange={(e) => setConstructorContratado(e.target.value)}
              placeholder="Ej. Constructora Almacenes Universal S.A."
              required
            />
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
