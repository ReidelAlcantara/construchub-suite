// ===================================================================
// COMPONENTE: Formulario de Objeto de Obra (crear/editar)
// ===================================================================
// Modal con los campos:
//   - Datos básicos: Nombre, Constructor contratado, Número de contrato
//   - Valores y Suplementos (en CUP):
//       * Valor Plan de Inversiones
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
  valorPlanInversiones?: number | null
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
  /** Si se proporciona, el formulario entra en modo edición. */
  objetoInicial?: {
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
    valorPlanInversiones?: number | null
    valorContratoInicial?: number | null
    suplemento1?: number | null
    suplemento2?: number | null
    suplemento3?: number | null
    suplemento4?: number | null
  } | null
  /** Contexto: nombre de la obra y año activo (para mostrar). */
  contexto?: {
    nombreObra: string
    ejercicioAnio: number | null
  } | null
}

export function ObjetoFormDialog(props: ObjetoFormDialogProps) {
  const { open, onOpenChange } = props
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {/* key fuerza el remount para reiniciar el estado del formulario
            cuando el modal se abre. Esto evita setState en useEffect. */}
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

  // Campos financieros: usamos string para permitir input vacío.
  // Si el valor es null en el objeto inicial, dejamos string vacío.
  const fmt = (v?: number | null) => (v !== null && v !== undefined ? String(v) : '')
  const [valorPlanInversiones, setValorPlanInversiones] = useState(
    fmt(objetoInicial?.valorPlanInversiones),
  )
  const [valorContratoInicial, setValorContratoInicial] = useState(
    fmt(objetoInicial?.valorContratoInicial),
  )
  const [suplemento1, setSuplemento1] = useState(fmt(objetoInicial?.suplemento1))
  const [suplemento2, setSuplemento2] = useState(fmt(objetoInicial?.suplemento2))
  const [suplemento3, setSuplemento3] = useState(fmt(objetoInicial?.suplemento3))
  const [suplemento4, setSuplemento4] = useState(fmt(objetoInicial?.suplemento4))

  // Helper: convierte string a number | null.
  // String vacío = null (no especificado).
  const parse = (s: string): number | null => {
    if (s.trim() === '') return null
    const n = parseFloat(s)
    return Number.isNaN(n) ? null : n
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await onGuardar({
      nombre: nombre.trim(),
      constructorContratado: constructorContratado.trim(),
      numeroContrato: numeroContrato.trim(),
      valoresFinancieros: {
        valorPlanInversiones: parse(valorPlanInversiones),
        valorContratoInicial: parse(valorContratoInicial),
        suplemento1: parse(suplemento1),
        suplemento2: parse(suplemento2),
        suplemento3: parse(suplemento3),
        suplemento4: parse(suplemento4),
      },
    })
  }

  const esValido =
    nombre.trim().length >= 3 &&
    constructorContratado.trim().length >= 3 &&
    numeroContrato.trim().length >= 1

  // Helper para validar que un campo numérico sea positivo o vacío.
  const esNumValido = (s: string) => s.trim() === '' || (!Number.isNaN(parseFloat(s)) && parseFloat(s) >= 0)

  const todosNumValidos =
    esNumValido(valorPlanInversiones) &&
    esNumValido(valorContratoInicial) &&
    esNumValido(suplemento1) &&
    esNumValido(suplemento2) &&
    esNumValido(suplemento3) &&
    esNumValido(suplemento4)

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

        {/* === Sección: Valores y Suplementos (CUP) === */}
        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Valores y Suplementos (CUP)
            </h3>
            <p className="text-xs text-muted-foreground mt-1">
              Todos los valores son opcionales. Puede completarlos ahora o
              editarlos después.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="objeto-plan">Valor Plan de Inversiones</Label>
            <Input
              id="objeto-plan"
              type="number"
              min={0}
              step="0.01"
              value={valorPlanInversiones}
              onChange={(e) => setValorPlanInversiones(e.target.value)}
              placeholder="0.00"
              inputMode="decimal"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="objeto-contrato-inicial">Valor Contrato Inicial</Label>
            <Input
              id="objeto-contrato-inicial"
              type="number"
              min={0}
              step="0.01"
              value={valorContratoInicial}
              onChange={(e) => setValorContratoInicial(e.target.value)}
              placeholder="0.00"
              inputMode="decimal"
            />
          </div>

          {/* Suplementos en grid 2 columnas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="objeto-sup1">Suplemento 1</Label>
              <Input
                id="objeto-sup1"
                type="number"
                min={0}
                step="0.01"
                value={suplemento1}
                onChange={(e) => setSuplemento1(e.target.value)}
                placeholder="0.00"
                inputMode="decimal"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="objeto-sup2">Suplemento 2</Label>
              <Input
                id="objeto-sup2"
                type="number"
                min={0}
                step="0.01"
                value={suplemento2}
                onChange={(e) => setSuplemento2(e.target.value)}
                placeholder="0.00"
                inputMode="decimal"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="objeto-sup3">Suplemento 3</Label>
              <Input
                id="objeto-sup3"
                type="number"
                min={0}
                step="0.01"
                value={suplemento3}
                onChange={(e) => setSuplemento3(e.target.value)}
                placeholder="0.00"
                inputMode="decimal"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="objeto-sup4">Suplemento 4</Label>
              <Input
                id="objeto-sup4"
                type="number"
                min={0}
                step="0.01"
                value={suplemento4}
                onChange={(e) => setSuplemento4(e.target.value)}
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
          disabled={!esValido || !todosNumValidos || cargando}
        >
          {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {objetoInicial ? 'Guardar cambios' : 'Crear objeto'}
        </Button>
      </DialogFooter>
    </>
  )
}
