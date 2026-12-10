// ===================================================================
// COMPONENTE: Formulario de Obra (crear/editar)
// ===================================================================
// Sprint 3 · Capa 4 — primer flujo migrado al kit estándar:
// DialogoFormulario + CampoFormulario + PieFormulario y errores
// inline con useErroresFormulario (antes: botón mudo sin explicación).
//
// El componente interno se remonta con key cuando se abre, lo que
// reinicia los valores del formulario sin usar setState en effect.
// ===================================================================

'use client'

import { useState } from 'react'
import { Building2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import {
  CampoFormulario,
  DialogoFormulario,
  PieFormulario,
} from '@/presentation/components/compartidos/formulario'
import { useErroresFormulario } from '@/presentation/components/compartidos/use-errores'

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
    <DialogoFormulario
      open={open}
      onOpenChange={onOpenChange}
      titulo={props.obraInicial ? 'Editar obra' : 'Nueva obra'}
      descripcion={
        props.obraInicial
          ? 'Modifique los datos de la obra. Los cambios se aplican a todos los ejercicios contables.'
          : 'Complete los datos de la nueva obra. La obra será válida para todos los ejercicios contables.'
      }
      icono={<Building2 className="h-5 w-5 text-primary" />}
    >
      {/* key fuerza el remount para reiniciar el estado del formulario
          cuando el modal se abre. Esto evita setState en useEffect. */}
      {open && (
        <ObraFormContent key={`obra-${props.obraInicial?.id ?? 'new'}`} {...props} />
      )}
    </DialogoFormulario>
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

  const { errores, validar, limpiar } = useErroresFormulario()

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    // Habitaciones es opcional: si está vacío, se envía 0.
    const strHabitaciones = habitacionesTotales.trim()
    const habitaciones =
      strHabitaciones === '' ? 0 : parseInt(strHabitaciones, 10)

    const esValido = validar([
      {
        campo: 'nombre',
        id: 'obra-nombre',
        error:
          nombre.trim().length < 3
            ? 'El nombre debe tener al menos 3 caracteres.'
            : undefined,
      },
      {
        campo: 'instalacionHotelera',
        id: 'obra-instalacion',
        error:
          instalacionHotelera.trim().length < 3
            ? 'La instalación hotelera debe tener al menos 3 caracteres.'
            : undefined,
      },
      {
        campo: 'cadenaHotelera',
        id: 'obra-cadena',
        error:
          cadenaHotelera.trim().length < 2
            ? 'La cadena hotelera debe tener al menos 2 caracteres.'
            : undefined,
      },
      {
        campo: 'habitacionesTotales',
        id: 'obra-habitaciones',
        error:
          strHabitaciones !== '' && (Number.isNaN(habitaciones) || habitaciones < 0)
            ? 'Introduzca un número de habitaciones válido (0 o más).'
            : undefined,
      },
    ])
    if (!esValido) return

    await onGuardar({
      nombre: nombre.trim(),
      instalacionHotelera: instalacionHotelera.trim(),
      cadenaHotelera: cadenaHotelera.trim(),
      habitacionesTotales: habitaciones,
    })
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        <CampoFormulario
          id="obra-nombre"
          etiqueta="Nombre de la obra"
          requerido
          error={errores.nombre}
        >
          <Input
            id="obra-nombre"
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value)
              limpiar('nombre')
            }}
            placeholder="Ej. Remodelación Hotel Varadero"
            autoFocus
          />
        </CampoFormulario>

        <CampoFormulario
          id="obra-instalacion"
          etiqueta="Instalación hotelera"
          requerido
          error={errores.instalacionHotelera}
        >
          <Input
            id="obra-instalacion"
            value={instalacionHotelera}
            onChange={(e) => {
              setInstalacionHotelera(e.target.value)
              limpiar('instalacionHotelera')
            }}
            placeholder="Ej. Hotel Varadero Internacional"
          />
        </CampoFormulario>

        <CampoFormulario
          id="obra-cadena"
          etiqueta="Cadena hotelera"
          requerido
          error={errores.cadenaHotelera}
        >
          <Input
            id="obra-cadena"
            value={cadenaHotelera}
            onChange={(e) => {
              setCadenaHotelera(e.target.value)
              limpiar('cadenaHotelera')
            }}
            placeholder="Ej. Cubanacan, Gaviota, Meliá..."
          />
        </CampoFormulario>

        <CampoFormulario
          id="obra-habitaciones"
          etiqueta="Habitaciones totales"
          ayuda="Número total de habitaciones (opcional)."
          error={errores.habitacionesTotales}
        >
          <Input
            id="obra-habitaciones"
            type="number"
            min={0}
            value={habitacionesTotales}
            onChange={(e) => {
              setHabitacionesTotales(e.target.value)
              limpiar('habitacionesTotales')
            }}
            placeholder="Ej. 350"
            inputMode="numeric"
          />
        </CampoFormulario>
      </form>

      <PieFormulario
        onCancelar={() => onOpenChange(false)}
        onGuardar={() => void handleSubmit()}
        cargando={cargando}
        etiquetaGuardar={obraInicial ? 'Guardar cambios' : 'Crear obra'}
      />
    </>
  )
}
