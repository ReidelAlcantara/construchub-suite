// ===================================================================
// COMPONENTE: Formulario de Objeto de Obra (crear/editar)
// ===================================================================
// Modal con los campos: Nombre, Constructor contratado, Número de contrato.
// Los objetos se asocian al ejercicio contable activo.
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
import { Loader2 } from 'lucide-react'

interface ObjetoFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGuardar: (input: {
    nombre: string
    constructorContratado: string
    numeroContrato: string
  }) => Promise<void>
  cargando: boolean
  /** Si se proporciona, el formulario entra en modo edición. */
  objetoInicial?: {
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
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
      <DialogContent>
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
  // Inicialización directa desde props (sin useEffect).
  const [nombre, setNombre] = useState(objetoInicial?.nombre ?? '')
  const [constructorContratado, setConstructorContratado] = useState(
    objetoInicial?.constructorContratado ?? '',
  )
  const [numeroContrato, setNumeroContrato] = useState(
    objetoInicial?.numeroContrato ?? '',
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await onGuardar({
      nombre: nombre.trim(),
      constructorContratado: constructorContratado.trim(),
      numeroContrato: numeroContrato.trim(),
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

      <form onSubmit={handleSubmit} className="space-y-4 py-2">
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
          <p className="text-xs text-muted-foreground">
            Identificador del contrato suscrito con el constructor.
          </p>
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
