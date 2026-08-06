// ===================================================================
// COMPONENTE: Formulario de Obra (crear/editar)
// ===================================================================
// Modal con los campos: Nombre, Instalación Hotelera, Cadena Hotelera,
// Habitaciones Totales.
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

interface ObraFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGuardar: (input: {
    nombre: string
    instalacionHotelera: string
    cadenaHotelera: string
    habitacionesTotales: number
  }) => Promise<void>
  cargando: boolean
  /** Si se proporciona, el formulario entra en modo edición. */
  obraInicial?: {
    id: string
    nombre: string
    instalacionHotelera: string
    cadenaHotelera: string
    habitacionesTotales: number
  } | null
}

export function ObraFormDialog(props: ObraFormDialogProps) {
  const { open, onOpenChange } = props
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* key fuerza el remount para reiniciar el estado del formulario
            cuando el modal se abre. Esto evita setState en useEffect. */}
        {open && <ObraFormContent key={`obra-${props.obraInicial?.id ?? 'new'}`} {...props} />}
      </DialogContent>
    </Dialog>
  )
}

function ObraFormContent({
  onGuardar,
  cargando,
  obraInicial,
  onOpenChange,
}: ObraFormDialogProps) {
  // Inicialización directa desde props (sin useEffect).
  const [nombre, setNombre] = useState(obraInicial?.nombre ?? '')
  const [instalacionHotelera, setInstalacionHotelera] = useState(
    obraInicial?.instalacionHotelera ?? '',
  )
  const [cadenaHotelera, setCadenaHotelera] = useState(
    obraInicial?.cadenaHotelera ?? '',
  )
  const [habitacionesTotales, setHabitacionesTotales] = useState(
    obraInicial ? String(obraInicial.habitacionesTotales) : '',
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const habitaciones = parseInt(habitacionesTotales, 10)
    if (Number.isNaN(habitaciones) || habitaciones < 0) return

    await onGuardar({
      nombre: nombre.trim(),
      instalacionHotelera: instalacionHotelera.trim(),
      cadenaHotelera: cadenaHotelera.trim(),
      habitacionesTotales: habitaciones,
    })
  }

  const esValido =
    nombre.trim().length >= 3 &&
    instalacionHotelera.trim().length >= 3 &&
    cadenaHotelera.trim().length >= 2 &&
    habitacionesTotales !== '' &&
    !Number.isNaN(parseInt(habitacionesTotales, 10)) &&
    parseInt(habitacionesTotales, 10) >= 0

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {obraInicial ? 'Editar obra' : 'Nueva obra'}
        </DialogTitle>
        <DialogDescription>
          {obraInicial
            ? 'Modifique los datos de la obra. Los cambios se aplican a todos los ejercicios contables.'
            : 'Complete los datos de la nueva obra. La obra será válida para todos los ejercicios contables.'}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4 py-2">
        <div className="space-y-2">
          <Label htmlFor="obra-nombre">Nombre de la obra *</Label>
          <Input
            id="obra-nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Remodelación Hotel Varadero"
            autoFocus
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="obra-instalacion">Instalación hotelera *</Label>
          <Input
            id="obra-instalacion"
            value={instalacionHotelera}
            onChange={(e) => setInstalacionHotelera(e.target.value)}
            placeholder="Ej. Hotel Varadero Internacional"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="obra-cadena">Cadena hotelera *</Label>
          <Input
            id="obra-cadena"
            value={cadenaHotelera}
            onChange={(e) => setCadenaHotelera(e.target.value)}
            placeholder="Ej. Cubanacan, Gaviota, Meliá..."
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="obra-habitaciones">Habitaciones totales *</Label>
          <Input
            id="obra-habitaciones"
            type="number"
            min={0}
            value={habitacionesTotales}
            onChange={(e) => setHabitacionesTotales(e.target.value)}
            placeholder="Ej. 350"
            inputMode="numeric"
            required
          />
          <p className="text-xs text-muted-foreground">
            Número total de habitaciones de la instalación hotelera.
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
          {obraInicial ? 'Guardar cambios' : 'Crear obra'}
        </Button>
      </DialogFooter>
    </>
  )
}
