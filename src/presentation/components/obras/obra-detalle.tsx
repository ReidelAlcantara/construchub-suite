// ===================================================================
// COMPONENTE: Detalle de Obra (lista de objetos)
// ===================================================================
// Muestra la información de una obra y la lista de objetos de obra
// asociados al ejercicio contable activo. Permite:
// - Crear nuevo objeto (botón "Nuevo objeto")
// - Editar un objeto (icono lápiz)
// - Eliminar un objeto (icono papelera)
//
// Aislamiento: los objetos mostrados son SOLO los del ejercicio activo.
// Si se cambia de año, la lista se actualiza automáticamente.
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Building2,
  Hotel,
  BedDouble,
  Layers,
  FileText,
  HardHat,
  CalendarRange,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { useObras } from '@/presentation/viewmodels/obras.viewmodel'
import {
  useObjetosObra,
  useCrearObjeto,
  useActualizarObjeto,
  useEliminarObjeto,
} from '@/presentation/viewmodels/objetos.viewmodel'
import { ObjetoFormDialog } from './objeto-form-dialog'
import { toast } from 'sonner'

interface ObraDetalleProps {
  obraId: string
  onVolver: () => void
}

export function ObraDetalle({ obraId, onVolver }: ObraDetalleProps) {
  const { sesion } = useAuthViewModel()
  const { data: obras = [] } = useObras()
  const { data: objetos = [], isLoading } = useObjetosObra(obraId)
  const crearObjeto = useCrearObjeto()
  const actualizarObjeto = useActualizarObjeto(obraId)
  const eliminarObjeto = useEliminarObjeto(obraId)

  const [modalCrear, setModalCrear] = useState(false)
  const [objetoEditar, setObjetoEditar] = useState<{
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
  } | null>(null)
  const [objetoEliminar, setObjetoEliminar] = useState<{
    id: string
    nombre: string
  } | null>(null)

  if (!sesion) return null

  // Buscar la obra en la lista cacheada.
  const obra = obras.find((o) => o.id === obraId)

  if (!obra) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Obra no encontrada.</p>
        <Button variant="outline" onClick={onVolver} className="mt-4">
          Volver a obras
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Encabezado con botón volver */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <Button
          variant="ghost"
          size="sm"
          onClick={onVolver}
          className="mb-4 -ml-2 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Volver a obras
        </Button>

        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="h-14 w-14 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Hotel className="h-7 w-7 text-primary" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-3xl font-bold tracking-tight mb-1 break-words">
                {obra.nombre}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5" />
                  {obra.instalacionHotelera}
                </span>
                <span className="text-border">·</span>
                <span>{obra.cadenaHotelera}</span>
                <span className="text-border">·</span>
                <span className="flex items-center gap-1">
                  <BedDouble className="h-3.5 w-3.5" />
                  {obra.habitacionesTotales} hab.
                </span>
              </div>
            </div>
          </div>

          <Button onClick={() => setModalCrear(true)} className="h-11 self-start">
            <Plus className="mr-2 h-4 w-4" />
            Nuevo objeto
          </Button>
        </div>
      </motion.div>

      {/* Banner de aviso: aislamiento por ejercicio */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 flex items-center gap-3"
      >
        <CalendarRange className="h-5 w-5 text-primary flex-shrink-0" />
        <div className="text-sm">
          <p className="font-medium">
            Mostrando objetos del ejercicio <strong>{sesion.ejercicioAnio}</strong>
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Los objetos son específicos de cada año. Cambie el ejercicio en la
            barra superior para ver objetos de otros años.
          </p>
        </div>
      </motion.div>

      {/* Lista de objetos */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-primary" />
                Objetos de obra
              </CardTitle>
              <CardDescription>
                {objetos.length === 0
                  ? 'No hay objetos registrados para este ejercicio.'
                  : `${objetos.length} objeto(s) en el ejercicio ${sesion.ejercicioAnio}`}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : objetos.length === 0 ? (
            <div className="text-center py-12">
              <Layers className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground mb-4">
                No hay objetos de obra para el ejercicio {sesion.ejercicioAnio}.
              </p>
              <p className="text-xs text-muted-foreground mb-6">
                Los objetos son donde se llevan las estadísticas: constructor,
                contrato, gastos, materiales, etc.
              </p>
              <Button onClick={() => setModalCrear(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Crear primer objeto
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {objetos.map((objeto) => (
                <motion.div
                  key={objeto.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="group rounded-xl border border-border hover:border-primary/40 transition-all p-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    {/* Icono + nombre */}
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="h-10 w-10 rounded-lg bg-accent/10 flex items-center justify-center flex-shrink-0">
                        <HardHat className="h-5 w-5 text-accent" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display font-semibold truncate">
                          {objeto.nombre}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <HardHat className="h-3 w-3" />
                            {objeto.constructorContratado}
                          </span>
                          <span className="text-border">·</span>
                          <span className="flex items-center gap-1 font-mono">
                            <FileText className="h-3 w-3" />
                            {objeto.numeroContrato}
                          </span>
                          <span className="text-border">·</span>
                          <span>Por {objeto.nombreResponsable}</span>
                        </div>
                      </div>
                    </div>

                    {/* Acciones */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Badge variant="outline" className="text-[10px]">
                        {objeto.ejercicioAnio}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() =>
                          setObjetoEditar({
                            id: objeto.id,
                            nombre: objeto.nombre,
                            constructorContratado: objeto.constructorContratado,
                            numeroContrato: objeto.numeroContrato,
                          })
                        }
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() =>
                          setObjetoEliminar({
                            id: objeto.id,
                            nombre: objeto.nombre,
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal: Crear objeto */}
      <ObjetoFormDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        cargando={crearObjeto.isPending}
        contexto={{
          nombreObra: obra.nombre,
          ejercicioAnio: sesion.ejercicioAnio,
        }}
        onGuardar={async (input) => {
          try {
            await crearObjeto.mutateAsync({ obraId, ...input })
            toast.success(`Objeto "${input.nombre}" creado en ${sesion.ejercicioAnio}`)
            setModalCrear(false)
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : 'Error al crear objeto',
            )
          }
        }}
      />

      {/* Modal: Editar objeto */}
      {objetoEditar && (
        <ObjetoFormDialog
          open
          onOpenChange={(open) => !open && setObjetoEditar(null)}
          cargando={actualizarObjeto.isPending}
          objetoInicial={objetoEditar}
          contexto={{
            nombreObra: obra.nombre,
            ejercicioAnio: sesion.ejercicioAnio,
          }}
          onGuardar={async (input) => {
            try {
              await actualizarObjeto.mutateAsync({ id: objetoEditar.id, ...input })
              toast.success('Objeto actualizado')
              setObjetoEditar(null)
            } catch (error) {
              toast.error(
                error instanceof Error ? error.message : 'Error al actualizar objeto',
              )
            }
          }}
        />
      )}

      {/* Confirmar eliminación de objeto */}
      <AlertDialog
        open={!!objetoEliminar}
        onOpenChange={(open) => !open && setObjetoEliminar(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar objeto de obra?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará el objeto <strong>{objetoEliminar?.nombre}</strong>{' '}
              del ejercicio {sesion.ejercicioAnio}. Esta acción no afecta a
              objetos de otros ejercicios.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!objetoEliminar) return
                try {
                  await eliminarObjeto.mutateAsync(objetoEliminar.id)
                  toast.success('Objeto eliminado')
                  setObjetoEliminar(null)
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : 'Error al eliminar objeto',
                  )
                }
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
