// ===================================================================
// SCHEMAS DE VALIDACIÓN ZOD
// ===================================================================
// Centraliza todos los schemas de validación para los bodies de
// POST/PATCH en las API routes. Reemplaza el patrón inseguro
// `body as { ... }` por `schema.parse(body)` que valida tipos,
// rangos y formatos.
//
// Uso en route handlers:
//   import { crearObraSchema } from '@gestion/lib/validation-schemas'
//   const body = await request.json()
//   const parsed = crearObraSchema.safeParse(body)
//   if (!parsed.success) {
//     return apiValidationError(formatZodErrors(parsed.error))
//   }
//   // parsed.data está tipado correctamente
// ===================================================================

import { z } from 'zod'

// === Helpers ===

/**
 * Convierte un error de Zod en un objeto { campo: mensaje } plano.
 */
export function formatZodErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {}
  for (const issue of error.issues) {
    const path = issue.path.join('.') || '_'
    if (!result[path]) {
      result[path] = issue.message
    }
  }
  return result
}

// === Esquemas reutilizables ===

const positivo = z.number().positive().or(z.string().regex(/^\d+(\.\d+)?$/).transform(Number))

const noVacio = z.string().trim().min(1, 'Campo obligatorio')

// === Obras ===

export const crearObraSchema = z.object({
  nombre: z.string().trim().min(3, 'Mínimo 3 caracteres').max(200, 'Máximo 200 caracteres'),
  instalacionHotelera: z.string().trim().min(2, 'Mínimo 2 caracteres').max(200),
  cadenaHotelera: z.string().trim().min(2, 'Mínimo 2 caracteres').max(200),
  // v1.43.0: 0 es válido («sin dato», campo opcional del formulario).
  // Antes exigía .positive() y rechazaba el 0 que envía el formulario
  // cuando «Habitaciones totales» queda vacío → error 400 invisible.
  habitacionesTotales: z.number().int().nonnegative('Debe ser 0 o más'),
})

export type CrearObraInput = z.infer<typeof crearObraSchema>

export const actualizarObraSchema = z.object({
  nombre: z.string().trim().min(3).max(200).optional(),
  instalacionHotelera: z.string().trim().min(2).max(200).optional(),
  cadenaHotelera: z.string().trim().min(2).max(200).optional(),
  habitacionesTotales: z.number().int().nonnegative('Debe ser 0 o más').optional(),
})

// === Objetos de obra ===

export const crearObjetoSchema = z.object({
  nombre: z.string().trim().min(3, 'Mínimo 3 caracteres').max(200),
  constructorContratado: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  numeroContrato: z.string().trim().min(1, 'Número de contrato obligatorio'),
  constructorNit: z.string().nullable().optional(),
  entidadInversionistaNombre: z.string().nullable().optional(),
  entidadInversionistaNit: z.string().nullable().optional(),
  valorContratoInicial: z.number().nonnegative().nullable().optional(),
  suplemento1: z.number().nonnegative().nullable().optional(),
  suplemento2: z.number().nonnegative().nullable().optional(),
  suplemento3: z.number().nonnegative().nullable().optional(),
  suplemento4: z.number().nonnegative().nullable().optional(),
})

export type CrearObjetoInput = z.infer<typeof crearObjetoSchema>

// === Cartas Límites ===

const especialidades = [
  'ARQUITECTURA', 'ESTRUCTURAL', 'ELECTRICA', 'HIDROSANITARIA',
  'CLIMATIZACION', 'VENTILACION', 'COMUNICACIONES', 'GAS',
  'URBANISMO', 'ESPECIAL',
] as const

export const crearCartaLimiteSchema = z.object({
  objetoObraId: z.string().min(1, 'objetoObraId requerido'),
  especialidad: z.enum(especialidades),
  codigo: z.string().trim().min(1, 'Código obligatorio'),
  titulo: z.string().trim().min(3, 'Mínimo 3 caracteres'),
  normaReferencia: z.string().optional().default('NC 1134:2012'),
  moneda: z.enum(['CUP', 'MLC', 'USD']).optional().default('CUP'),
  fechaEmision: z.string().nullable().optional(),
  elaboradoPor: z.string().nullable().optional(),
  aprobadoPor: z.string().nullable().optional(),
  estado: z.enum(['BORRADOR', 'EMITIDO', 'APROBADO']).optional().default('BORRADOR'),
  observaciones: z.string().nullable().optional(),
})

export type CrearCartaLimiteInput = z.infer<typeof crearCartaLimiteSchema>

export const crearItemCartaSchema = z.object({
  codigo: z.string().trim().min(1),
  descripcion: z.string().trim().min(1, 'Descripción obligatoria'),
  unidad: z.string().trim().min(1, 'Unidad obligatoria'),
  cantidad: positivo,
  precioUnit: positivo,
  observaciones: z.string().nullable().optional(),
})

export type CrearItemCartaInput = z.infer<typeof crearItemCartaSchema>

// === Áreas de ejecución ===

export const crearAreaSchema = z.object({
  objetoObraId: z.string().min(1, 'objetoObraId requerido'),
  padreId: z.string().nullable().optional(),
  nombre: z.string().trim().min(2, 'Mínimo 2 caracteres').max(200),
  tipo: z.string().optional(),
  descripcion: z.string().nullable().optional(),
})

export type CrearAreaInput = z.infer<typeof crearAreaSchema>

export const crearCantidadAreaSchema = z.object({
  tipoTrabajo: z.string().trim().min(1, 'Tipo de trabajo obligatorio'),
  unidad: z.string().trim().min(1, 'Unidad obligatoria'),
  cantidad: positivo,
  especialidad: z.string().nullable().optional(),
  partidaCodigo: z.string().nullable().optional(),
  precioUnit: z.number().nonnegative().nullable().optional(),
  observaciones: z.string().nullable().optional(),
})

export type CrearCantidadAreaInput = z.infer<typeof crearCantidadAreaSchema>

// === Certificaciones ===

export const crearCertificacionSchema = z.object({
  fecha: z.string().min(1, 'Fecha obligatoria'),
  observaciones: z.string().nullable().optional(),
  obraId: z.string().min(1, 'obraId obligatorio'),
  objetoObraId: z.string().min(1, 'objetoObraId obligatorio'),
  presupuestoId: z.string().nullable().optional(),
  constructorId: z.string().nullable().optional(),
  numeroContrato: z.string().nullable().optional(),
  numeroFactura: z.string().nullable().optional(),
  // nonnegative (y no 'positivo'): el formulario puede enviar 0 y el
  // backend siempre lo aceptó — mismo comportamiento que antes de Zod.
  valorCertificado: z.number().nonnegative(),
  descuentoMateriales: z.number().nonnegative().optional().default(0),
  factor: z.number().nonnegative().nullable().optional(),
  elaboradoPorId: z.string().nullable().optional(),
  aprobadoPorId: z.string().nullable().optional(),
})

export type CrearCertificacionInput = z.infer<typeof crearCertificacionSchema>

// === Presupuestos de obra ===

export const crearPresupuestoSchema = z.object({
  observaciones: z.string().nullable().optional(),
  obraId: z.string().min(1, 'obraId obligatorio'),
  objetoObraId: z.string().min(1, 'objetoObraId obligatorio'),
  constructorId: z.string().nullable().optional(),
  numeroContrato: z.string().nullable().optional(),
  valorContratoInicial: z.number().nonnegative().nullable().optional(),
  suplemento1: z.number().nonnegative().nullable().optional(),
  suplemento2: z.number().nonnegative().nullable().optional(),
  suplemento3: z.number().nonnegative().nullable().optional(),
  suplemento4: z.number().nonnegative().nullable().optional(),
  elaboradoPorId: z.string().nullable().optional(),
  aprobadoPorId: z.string().nullable().optional(),
})

export type CrearPresupuestoInput = z.infer<typeof crearPresupuestoSchema>

// === Vales de salida ===

export const crearValeSchema = z.object({
  fecha: z.string().min(1, 'Fecha obligatoria'),
  observaciones: z.string().nullable().optional(),
  clienteId: z.string().nullable().optional(),
  entregadoAId: z.string().nullable().optional(),
  solicitadoPorId: z.string().nullable().optional(),
  elaboradoPorId: z.string().nullable().optional(),
  aprobadoPorId: z.string().nullable().optional(),
  obraId: z.string().min(1, 'obraId obligatorio'),
  objetoObraId: z.string().nullable().optional(),
  estado: z.enum(['BORRADOR', 'EMITIDO', 'APROBADO', 'ANULADO']).optional(),
  materiales: z.array(z.object({
    referencia: z.string().min(1),
    descripcion: z.string().min(1),
    um: z.string().min(1),
    cantidad: positivo,
    costoMN: positivo,
  })).optional().default([]),
})

export type CrearValeInput = z.infer<typeof crearValeSchema>

// === Configuración ===

const tiposConfiguracion = [
  'CONSTRUCTOR', 'CLIENTE', 'ENTIDAD_INVERSIONISTA', 'ELABORADO_POR',
  'APROBADO_POR', 'ENTREGADO_A', 'SOLICITADO_POR', 'SERVICIO',
  'FACTOR_CERTIFICACION', 'ACTIVIDAD_EJECUCION',
] as const

export const crearConfiguracionSchema = z.object({
  tipo: z.enum(tiposConfiguracion),
  nombre: z.string().trim().min(1, 'Nombre obligatorio'),
  nit: z.string().nullable().optional(),
  factor: z.number().nonnegative().nullable().optional(),
  descripcion: z.string().optional().default(''),
})

export type CrearConfiguracionInput = z.infer<typeof crearConfiguracionSchema>

// === Informe de Ejecución de Inversiones (v1.23.0) ===

/**
 * Cuerpo del POST /api/informes-ejecucion: elaborar un informe del
 * estado de la inversión de un objeto de obra. Los actores y las
 * estadísticas del cronograma NO vienen del cliente: el servidor
 * los toma del objeto/obra y del dominio (snapshot al elaborar).
 */
export const crearInformeEjecucionSchema = z.object({
  objetoObraId: z.string().min(1, 'objetoObraId requerido'),
  // Fecha de elaboración (YYYY-MM-DD); si falta, el servidor usa hoy.
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha en formato AAAA-MM-DD').optional(),
  // Redacción del informe (lo que teclea el usuario).
  estadoInversion: z.string().trim().min(3, 'Estado de la inversión: mínimo 3 caracteres').max(5000),
  estadoSuministros: z.string().trim().min(3, 'Estado de los suministros: mínimo 3 caracteres').max(5000),
  afectaciones: z.string().trim().max(5000).optional().default(''),
})

export type CrearInformeEjecucionInput = z.infer<typeof crearInformeEjecucionSchema>
