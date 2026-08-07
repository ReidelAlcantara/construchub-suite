// ===================================================================
// COMPONENTE: Detalle de Obra (lista de objetos con resumen financiero)
// ===================================================================
// Muestra la información de una obra y la lista de objetos de obra
// asociados al ejercicio contable activo. Permite:
// - Crear nuevo objeto (botón "Nuevo objeto")
// - Editar un objeto (icono lápiz)
// - Eliminar un objeto (icono papelera)
//
// Cada objeto muestra su RESUMEN FINANCIERO:
// - Valor Total Contratado = contrato inicial + suplementos
// - Diferencia contra Plan = plan - total contratado
//   * Positivo → texto azul
//   * Negativo → texto rojo
//
// Aislamiento: los objetos mostrados son SOLO los del ejercicio activo.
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
  TrendingUp,
  TrendingDown,
  Wallet,
  Calculator,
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
  /** Callback al hacer clic en un objeto → navega a la vista de detalle. */
  onSeleccionarObjeto: (objetoId: string) => void
}

/**
 * Formatea un número como moneda CUP.
 * Ej: 1234567.89 → "1,234,567.89 CUP"
 */
function formatCUP(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor) + ' CUP'
}

/**
 * Formatea sin el sufijo CUP (para tablas compactas).
 */
function formatNumero(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor)
}

export function ObraDetalle({ obraId, onVolver, onSeleccionarObjeto }: ObraDetalleProps) {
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
    valorPlanInversiones?: number | null
    valorContratoInicial?: number | null
    suplemento1?: number | null
    suplemento2?: number | null
    suplemento3?: number | null
    suplemento4?: number | null
  } | null>(null)
  const [objetoEliminar, setObjetoEliminar] = useState<{
    id: string
    nombre: string
  } | null>(null)

  if (!sesion) return null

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

  // Calcular totales del resumen financiero (sumando todos los objetos).
  const totales = objetos.reduce(
    (acc, o) => {
      if (o.valorPlanInversiones !== null) acc.totalPlan += o.valorPlanInversiones
      if (o.valorTotalContratado !== null) acc.totalContratado += o.valorTotalContratado
      if (o.diferenciaContraPlan !== null) acc.totalDiferencia += o.diferenciaContraPlan
      return acc
    },
    { totalPlan: 0, totalContratado: 0, totalDiferencia: 0 },
  )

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
              {/* === NOMBRE DE LA OBRA ===
                  Tipografía diferenciada: font-display (Space Grotesk),
                  mayor tamaño (text-3xl sm:text-4xl), color primary
                  (ámbar) para alto contraste vs. los datos. */}
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-primary mb-2 break-words">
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

      {/* === Resumen financiero consolidado (solo si hay objetos) === */}
      {objetos.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <Card className="bg-card/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Wallet className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">
                  Total Plan Inversiones
                </p>
                <p className="font-display text-lg font-bold truncate">
                  {formatCUP(totales.totalPlan)}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-accent/10 flex items-center justify-center">
                <Calculator className="h-5 w-5 text-accent" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">
                  Total Contratado
                </p>
                <p className="font-display text-lg font-bold truncate">
                  {formatCUP(totales.totalContratado)}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div
                className={`h-10 w-10 rounded-lg flex items-center justify-center ${
                  totales.totalDiferencia >= 0
                    ? 'bg-blue-500/10'
                    : 'bg-destructive/10'
                }`}
              >
                {totales.totalDiferencia >= 0 ? (
                  <TrendingUp className="h-5 w-5 text-blue-500" />
                ) : (
                  <TrendingDown className="h-5 w-5 text-destructive" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">
                  Diferencia contra Plan
                </p>
                <p
                  className={`font-display text-lg font-bold truncate ${
                    totales.totalDiferencia >= 0
                      ? 'text-blue-500'
                      : 'text-destructive'
                  }`}
                >
                  {formatCUP(totales.totalDiferencia)}
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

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
                contrato, valores y suplementos.
              </p>
              <Button onClick={() => setModalCrear(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Crear primer objeto
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {objetos.map((objeto) => (
                <ObjetoCard
                  key={objeto.id}
                  objeto={objeto}
                  onAbrirDetalle={() => onSeleccionarObjeto(objeto.id)}
                  onEditar={() =>
                    setObjetoEditar({
                      id: objeto.id,
                      nombre: objeto.nombre,
                      constructorContratado: objeto.constructorContratado,
                      numeroContrato: objeto.numeroContrato,
                      valorPlanInversiones: objeto.valorPlanInversiones,
                      valorContratoInicial: objeto.valorContratoInicial,
                      suplemento1: objeto.suplemento1,
                      suplemento2: objeto.suplemento2,
                      suplemento3: objeto.suplemento3,
                      suplemento4: objeto.suplemento4,
                    })
                  }
                  onEliminar={() =>
                    setObjetoEliminar({
                      id: objeto.id,
                      nombre: objeto.nombre,
                    })
                  }
                />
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

// ===================================================================
// Subcomponente: Tarjeta de un objeto con su resumen financiero
// ===================================================================

interface ObjetoCardProps {
  objeto: {
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
    valorPlanInversiones: number | null
    valorContratoInicial: number | null
    suplemento1: number | null
    suplemento2: number | null
    suplemento3: number | null
    suplemento4: number | null
    valorTotalContratado: number | null
    diferenciaContraPlan: number | null
    nombreResponsable: string
    ejercicioAnio: number
  }
  onAbrirDetalle: () => void
  onEditar: () => void
  onEliminar: () => void
}

function ObjetoCard({ objeto, onAbrirDetalle, onEditar, onEliminar }: ObjetoCardProps) {
  // Determinar si la diferencia es positiva (azul) o negativa (rojo).
  // null = no se puede calcular (faltan datos).
  const diferenciaPositiva =
    objeto.diferenciaContraPlan !== null && objeto.diferenciaContraPlan >= 0
  const diferenciaNegativa =
    objeto.diferenciaContraPlan !== null && objeto.diferenciaContraPlan < 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      // Toda la tarjeta es clickeable → abre el detalle del objeto.
      // cursor-pointer + hover destacado para indicar interactividad.
      onClick={onAbrirDetalle}
      className="group rounded-xl border border-border hover:border-primary/50 hover:shadow-md transition-all overflow-hidden cursor-pointer"
    >
      {/* Encabezado de la tarjeta */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 border-b border-border bg-muted/20">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="h-10 w-10 rounded-lg bg-accent/10 flex items-center justify-center flex-shrink-0 group-hover:bg-accent/20 transition-colors">
            <HardHat className="h-5 w-5 text-accent" />
          </div>
          <div className="min-w-0 flex-1">
            {/* === TÍTULO DEL OBJETO ===
                Tipografía diferenciada: font-display, mayor tamaño,
                color foreground con alto contraste. */}
            <h3 className="font-display text-lg font-bold text-foreground truncate group-hover:text-primary transition-colors">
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

        <div
          className="flex items-center gap-1 flex-shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <Badge variant="outline" className="text-[10px]">
            {objeto.ejercicioAnio}
          </Badge>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onEditar}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive hover:text-destructive"
            onClick={onEliminar}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* === Resumen financiero ===
          Organizado en 3 bloques visualmente separados:
          1) Valores base: Plan de Inversiones + Contrato Inicial
          2) Suplementos: 1, 2, 3, 4 (en grid 2x2 o 4 columnas)
          3) Resumen: Total Contratado + Diferencia contra Plan

          stopPropagation: aunque la tarjeta es clickeable, la sección
          financiera tiene su propio stopPropagation para evitar navegar
          al detalle al hacer clic en los valores (permitir selección
          de texto).
      */}
      <div
        className="p-4 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* --- Bloque 1: Valores base (Plan + Contrato Inicial) --- */}
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
            Valores base
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-lg border border-border bg-card/40 px-3 py-2.5">
              <div className="flex items-center gap-2 mb-1">
                <FileText className="h-3.5 w-3.5 text-primary" />
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  Plan de Inversiones
                </p>
              </div>
              <p className="text-base font-display font-bold font-mono">
                {formatCUP(objeto.valorPlanInversiones)}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card/40 px-3 py-2.5">
              <div className="flex items-center gap-2 mb-1">
                <FileText className="h-3.5 w-3.5 text-primary" />
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  Contrato Inicial
                </p>
              </div>
              <p className="text-base font-display font-bold font-mono">
                {formatCUP(objeto.valorContratoInicial)}
              </p>
            </div>
          </div>
        </div>

        {/* --- Bloque 2: Suplementos --- */}
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
            Suplementos
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <SuplementoItem label="Suplemento 1" valor={objeto.suplemento1} />
            <SuplementoItem label="Suplemento 2" valor={objeto.suplemento2} />
            <SuplementoItem label="Suplemento 3" valor={objeto.suplemento3} />
            <SuplementoItem label="Suplemento 4" valor={objeto.suplemento4} />
          </div>
        </div>

        {/* --- Separador visual antes del resumen --- */}
        <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent" />

        {/* --- Bloque 3: Resumen (Total Contratado + Diferencia contra Plan) --- */}
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
            Resumen financiero
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-lg bg-accent/10 border border-accent/20 px-3 py-2.5">
              <div className="flex items-center gap-2 mb-1">
                <Calculator className="h-3.5 w-3.5 text-accent" />
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  Valor Total Contratado
                </p>
              </div>
              <p className="text-lg font-display font-bold text-foreground">
                {formatCUP(objeto.valorTotalContratado)}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Contrato inicial + suplementos
              </p>
            </div>

            <div
              className={`rounded-lg border px-3 py-2.5 ${
                diferenciaPositiva
                  ? 'bg-blue-500/10 border-blue-500/30'
                  : diferenciaNegativa
                  ? 'bg-destructive/10 border-destructive/30'
                  : 'bg-muted/40 border-border'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                {diferenciaPositiva ? (
                  <TrendingUp className="h-3.5 w-3.5 text-blue-500" />
                ) : diferenciaNegativa ? (
                  <TrendingDown className="h-3.5 w-3.5 text-destructive" />
                ) : (
                  <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  Diferencia contra Plan
                </p>
              </div>
              <p
                className={`text-lg font-display font-bold ${
                  diferenciaPositiva
                    ? 'text-blue-500'
                    : diferenciaNegativa
                    ? 'text-destructive'
                    : 'text-foreground'
                }`}
              >
                {formatCUP(objeto.diferenciaContraPlan)}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {diferenciaPositiva && 'Plan mayor que contratado'}
                {diferenciaNegativa && 'Contratado mayor que plan'}
                {objeto.diferenciaContraPlan === null && 'Faltan datos para calcular'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// ===================================================================
// Sub-subcomponente: item individual de suplemento (compacto)
// ===================================================================

function SuplementoItem({
  label,
  valor,
}: {
  label: string
  valor: number | null
}) {
  return (
    <div className="rounded-md bg-muted/30 border border-border/60 px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-0.5">
        {label}
      </p>
      <p className="text-sm font-semibold font-mono">
        {formatNumero(valor)}
      </p>
    </div>
  )
}

