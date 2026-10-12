// ===================================================================
// CAPA DE DOMINIO - Tipos compartidos
// ===================================================================
// Estos tipos representan las entidades centrales del negocio,
// independientes de cualquier framework o base de datos.
// Cualquier referencia a Prisma, Next.js, etc. está PROHIBIDA aquí.
// ===================================================================

import type { CronogramaConsolidado } from './cronograma'

/**
 * Roles de usuario en el sistema.
 * - DUEÑO: acceso total a todos los datos y herramientas.
 * - ADMINISTRADOR: gestión operativa (definida por el dueño).
 * - USUARIO: acceso solo a sus propios datos.
 */
export type RolUsuario = 'DUEÑO' | 'ADMINISTRADOR' | 'USUARIO'

/**
 * Usuario del sistema. El PIN nunca se expone fuera del backend.
 */
export interface Usuario {
  id: string
  nombre: string
  rol: RolUsuario
  activo: boolean
  createdAt: Date
  updatedAt: Date
}

/**
 * Usuario sin campos sensibles para listados públicos (lista de acceso).
 */
export interface UsuarioPublico {
  id: string
  nombre: string
  rol: RolUsuario
}

/**
 * Ejercicio contable (año). Permite el aislamiento de datos por años.
 */
export interface EjercicioContable {
  id: string
  anio: number
  nombre: string
  activo: boolean
  cerrado: boolean
  createdAt: Date
  updatedAt: Date
}

/**
 * Datos del usuario autenticado en la sesión actual.
 */
export interface SesionUsuario {
  usuarioId: string
  nombre: string
  rol: RolUsuario
  ejercicioId: string | null
  ejercicioAnio: number | null
}

// ===================================================================
// ENTIDAD: Obra
// ===================================================================
// Una obra pertenece a un usuario responsable y está asociada al
// ejercicio contable activo en el momento de su creación. Las obras
// se aíslan por ejercicio contable (año) al igual que el resto de
// las entidades del sistema.
// ===================================================================

export interface Obra {
  id: string
  nombre: string
  instalacionHotelera: string
  cadenaHotelera: string
  habitacionesTotales: number
  usuarioId: string
  /**
   * v1.42.0: ejercicio de ORIGEN de la obra (referencia histórica de
   * las obras legadas) o null si la obra se creó directamente como
   * GLOBAL. Las obras son visibles en todos los ejercicios; los
   * OBJETOS son los que se aíslan por año.
   */
  ejercicioId: string | null
  createdAt: Date
  updatedAt: Date
  // === Última edición (v1.39.0) ===
  // Último usuario que ABRIÓ o MODIFICÓ la obra + momento. Opcional
  // para no romper constructores existentes (filas legadas sin sello
  // caen al fallback visual de la UI).
  ultimaEdicionUsuarioId?: string | null
  ultimaEdicionEn?: Date | null
  // Nota: el cronograma de ejecución NO se guarda en la obra: se
  // registra en cada ObjetoObra y la obra lo CONSOLIDA en runtime
  // (ver ObraConStats.cronograma y domain/cronograma.ts · v1.19.0).
}

/**
 * Obra con datos adicionales para listados (nombre del responsable,
 * cantidad de objetos en el ejercicio activo, etc.) + el cronograma
 * de ejecución CONSOLIDADO a partir de las fechas de sus objetos:
 * inicio = la más antigua, terminación = la más lejana, terminada
 * cuando todos sus objetos lo están.
 */
export interface ObraConStats extends Obra {
  nombreResponsable: string
  totalObjetosEnEjercicio: number
  /** Cronograma consolidado desde los objetos del ejercicio activo. */
  cronograma: CronogramaConsolidado
  /**
   * v1.39.0: nombre del último usuario que abrió o modificó la obra
   * (columna "Última edición" de la lista). null = fila legada sin
   * sello: la UI muestra el fallback (responsable + updatedAt).
   */
  nombreUltimaEdicion: string | null
  /** v1.42.0: año del ejercicio de origen (null = global de nacimiento). */
  ejercicioAnio: number | null
  /** v1.42.0: habitaciones FUERA DE ORDEN ahora (Σ cantidad activas). */
  habitacionesFueraOrden: number
}

// ===================================================================
// ENTIDAD: ObjetoObra
// ===================================================================
// Es donde se llevan las estadísticas de la obra. SÍ se aísla
// por ejercicio contable: cada año tiene sus propios objetos.
//
// Los campos financieros son todos en CUP (moneda nacional cubana)
// y son opcionales (null) para permitir crear el objeto primero y
// completar los valores después.
// ===================================================================

/**
 * Campos financieros de un objeto de obra (todos en CUP).
 * Todos son opcionales para permitir edición progresiva.
 *
 * Nota: Ya NO existe "valorPlanInversiones" ni "diferenciaContraPlan".
 * La nueva lógica es:
 *   - valorTotalContratado = valorContratoInicial + suplementos
 *   - totalCertificado = Σ certificaciones asociadas (cuando exista el módulo)
 *   - pendientePorFacturar = valorTotalContratado - totalCertificado
 */
export interface ValoresFinancierosObjeto {
  /** Valor del contrato inicial (CUP). */
  valorContratoInicial: number | null
  /** Suplemento 1 al contrato (CUP). */
  suplemento1: number | null
  /** Suplemento 2 al contrato (CUP). */
  suplemento2: number | null
  /** Suplemento 3 al contrato (CUP). */
  suplemento3: number | null
  /** Suplemento 4 al contrato (CUP). */
  suplemento4: number | null
}

export interface ObjetoObra extends ValoresFinancierosObjeto {
  id: string
  nombre: string
  constructorContratado: string
  numeroContrato: string
  constructorNit: string | null
  entidadInversionistaNombre: string | null
  entidadInversionistaNit: string | null
  obraId: string
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
  // === Cronograma de ejecución (v1.19.0) ===
  // Plazo planificado del objeto + marcador de terminado. El estado
  // (en término, atrasado, cumplió...) se calcula con
  // domain/cronograma.ts; la obra consolida el de sus objetos.
  fechaInicio: Date | null
  fechaFin: Date | null
  terminada: boolean
  fechaFinReal: Date | null
  // === Última edición (v1.39.0) ===
  // Mismo mecanismo que Obra: último usuario que abrió o modificó
  // el objeto + momento. Opcional (filas legadas sin sello).
  ultimaEdicionUsuarioId?: string | null
  ultimaEdicionEn?: Date | null
  // === Continuidad (v1.42.0) ===
  // El objeto marcado a final de año pasa al siguiente ejercicio:
  // en el original quedan estos campos; en la COPIA se rellena
  // continuidadDeId (apunta al original).
  /** true si este objeto fue pasado a un ejercicio posterior. */
  continuidad?: boolean
  /** Año del ejercicio al que se pasó (solo el original). */
  pasoAEjercicioAnio?: number | null
  /** Momento del pase (solo el original). */
  pasadoEn?: Date | null
  /** En la copia: id del objeto original del ejercicio anterior. */
  continuidadDeId?: string | null
}

/**
 * ObjetoObra con campos calculados (no almacenados en BD).
 * Se calculan en runtime a partir de los valores financieros.
 */
export interface ObjetoObraConStats extends ObjetoObra {
  nombreObra: string
  nombreResponsable: string
  ejercicioAnio: number
  /** v1.39.0: último usuario que abrió/modificó el objeto (null = legado). */
  nombreUltimaEdicion: string | null
  /** v1.42.0: año del objeto ORIGINAL del que este proviene (copias). */
  continuidadDeAnio: number | null
  /** Valor Total Contratado = contrato inicial + suma de suplementos. */
  valorTotalContratado: number | null
  /**
   * Total certificado = Σ certificaciones asociadas al objeto.
   * (Cuando exista el módulo de Certificaciones).
   * Por ahora siempre es 0.
   */
  totalCertificado: number
  /**
   * Pendiente por facturar = valorTotalContratado - totalCertificado.
   * - Positivo: queda por facturar (azul en UI)
   * - Negativo: se facturó de más (rojo en UI)
   * - null: no se puede calcular porque falta valorTotalContratado
   */
  pendientePorFacturar: number | null
}

// ===================================================================
// MÓDULO DE CONFIGURACIÓN
// ===================================================================

export type TipoConfiguracion =
  | 'CONSTRUCTOR'
  | 'CLIENTE'
  | 'ENTIDAD_INVERSIONISTA'
  | 'ELABORADO_POR'
  | 'APROBADO_POR'
  | 'ENTREGADO_A'
  | 'SOLICITADO_POR'
  | 'SERVICIO'
  | 'FACTOR_CERTIFICACION'
  | 'ACTIVIDAD_EJECUCION'

export interface ConfiguracionItem {
  id: string
  tipo: TipoConfiguracion
  nombre: string
  nit: string | null
  factor: number | null  // Factor personalizado para constructores (anula el global)
  descripcion: string | null
  activo: boolean
  /**
   * Si es null, el item es GLOBAL y se comparte entre todos los ejercicios.
   * Si tiene valor, es específico de un ejercicio (legacy).
   * Los items nuevos siempre se crean como null (globales).
   */
  ejercicioId: string | null
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}

// ===================================================================
// MÓDULO 2: ALMACÉN
// ===================================================================

export type EstadoDocumento = 'BORRADOR' | 'EMITIDO' | 'APROBADO' | 'ANULADO'

// ===================================================================
// ENTIDAD: HabitacionFueraOrden (v1.42.0)
// ===================================================================
// Habitaciones fuera de orden a nivel de OBRA. El total de
// habitaciones vive en la propia obra (formulario de creación);
// este registro detalla cuáles están fuera de servicio, por qué y
// a quién le corresponde la reparación: la cadena hotelera que
// opera el inmueble o la entidad inversionista (dueña del inmueble).
// ===================================================================

export type ResponsabilidadHabitacion =
  | 'CADENA_HOTELERA'
  | 'ENTIDAD_INVERSIONISTA'

export interface HabitacionFueraOrden {
  id: string
  obraId: string
  /** Etiqueta: "204", "204-A", "Bloque 300 — 301 a 312". */
  habitacion: string
  /** Habitaciones que representa el registro (rangos/bloques). */
  cantidad: number
  /** Nota / breve descripción de por qué está fuera de orden. */
  motivo: string
  responsable: ResponsabilidadHabitacion
  /** Desde cuándo está fuera de orden. */
  fechaFueraOrden: Date
  /** null = sigue fuera de orden; con fecha = recuperada (historial). */
  recuperadaEn: Date | null
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}

/** Registro con el nombre del usuario (para listados/UI). */
export interface HabitacionFueraOrdenConUsuario extends HabitacionFueraOrden {
  nombreUsuario: string
}

export interface InventarioItem {
  id: string
  referencia: string
  descripcion: string
  um: string
  cantidad: number
  disponible: number
  costoMN: number
  ejercicioId: string
  createdAt: Date
  updatedAt: Date
}

export type TipoAdjunto = 'PDF' | 'IMAGEN'

export type RefAdjunto =
  | 'VALE_SALIDA'
  | 'OFERTA_COMERCIAL'
  | 'FACTURA_COMERCIAL'
  | 'PRESUPUESTO_OBRA'
  | 'CERTIFICACION_OBRA'
  | 'FACTURA_SERVICIO'

export interface AdjuntoDocumento {
  id: string
  tipo: TipoAdjunto
  refTipo: RefAdjunto
  refId: string
  url: string
  nombre: string
  tamaño: number
  mimeType: string
  usuarioId: string
  createdAt: Date
}

export interface MaterialVale {
  id: string
  valeId: string
  codigo: string
  descripcion: string
  um: string
  cantidad: number
  observaciones: string | null
  createdAt: Date
}

export interface ValeSalida {
  id: string
  fecha: Date
  observaciones: string | null
  clienteId: string | null
  entregadoAId: string | null
  solicitadoPorId: string | null
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  obraId: string
  objetoObraId: string | null
  estado: EstadoDocumento
  asociadoAOferta: boolean
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
  // v1.41.0: sello de última edición (puede faltar en mocks antiguos).
  ultimaEdicionUsuarioId?: string | null
  ultimaEdicionEn?: Date | null
}

export interface ValeSalidaConRelaciones extends ValeSalida {
  cliente?: { id: string; nombre: string } | null
  entregadoA?: { id: string; nombre: string } | null
  solicitadoPor?: { id: string; nombre: string } | null
  elaboradoPor?: { id: string; nombre: string } | null
  aprobadoPor?: { id: string; nombre: string } | null
  obra: { id: string; nombre: string }
  objetoObra?: { id: string; nombre: string; numeroContrato: string; constructorContratado: string } | null
  usuario: { id: string; nombre: string }
  materiales: MaterialVale[]
  totalMateriales: number
  nombreResponsable: string
  // v1.41.0: sello «Última edición» (nombre + momento; null si el
  // vale aún no ha sido abierto ni modificado con sello).
  nombreUltimaEdicion: string | null
  ultimaEdicionEn: Date | null
}

export interface OfertaComercial {
  id: string
  fecha: Date
  observaciones: string | null
  valeId: string
  clienteId: string | null
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  obraId: string
  objetoObraId: string | null
  estado: EstadoDocumento
  asociadoAFactura: boolean
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}

export interface OfertaComercialConRelaciones extends OfertaComercial {
  vale?: { id: string; fecha: Date } | null
  cliente?: { id: string; nombre: string } | null
  elaboradoPor?: { id: string; nombre: string } | null
  aprobadoPor?: { id: string; nombre: string } | null
  obra: { id: string; nombre: string }
  objetoObra?: { id: string; nombre: string; numeroContrato: string; constructorContratado: string } | null
  usuario: { id: string; nombre: string }
  nombreResponsable: string
}

export interface FacturaComercial {
  id: string
  fecha: Date
  observaciones: string | null
  ofertaId: string
  clienteId: string | null
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  obraId: string
  objetoObraId: string | null
  estado: EstadoDocumento
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}

export interface FacturaComercialConRelaciones extends FacturaComercial {
  oferta?: { id: string; fecha: Date } | null
  cliente?: { id: string; nombre: string } | null
  elaboradoPor?: { id: string; nombre: string } | null
  aprobadoPor?: { id: string; nombre: string } | null
  obra: { id: string; nombre: string }
  objetoObra?: { id: string; nombre: string; numeroContrato: string; constructorContratado: string } | null
  usuario: { id: string; nombre: string }
  nombreResponsable: string
}

// ===================================================================
// MÓDULO 3: CONTROL DE PRESUPUESTOS
// ===================================================================

export interface PresupuestoObra {
  id: string
  observaciones: string | null
  obraId: string
  objetoObraId: string
  constructorId: string | null
  numeroContrato: string | null
  valorContratoInicial: number | null
  suplemento1: number | null
  suplemento2: number | null
  suplemento3: number | null
  suplemento4: number | null
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  estado: EstadoDocumento
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}

export interface PresupuestoObraConRelaciones extends PresupuestoObra {
  constructorItem?: { id: string; nombre: string } | null
  elaboradoPor?: { id: string; nombre: string } | null
  aprobadoPor?: { id: string; nombre: string } | null
  obra: { id: string; nombre: string }
  objetoObra?: { id: string; nombre: string; numeroContrato: string; constructorContratado: string } | null
  usuario: { id: string; nombre: string }
  nombreResponsable: string
  // Campos calculados
  valorTotalContratado: number | null
  totalCertificado: number
  pendientePorFacturar: number | null
}

export interface CertificacionObra {
  id: string
  fecha: Date
  mes: string
  observaciones: string | null
  obraId: string
  objetoObraId: string
  presupuestoId: string | null
  constructorId: string | null
  numeroContrato: string | null
  numeroFactura: string | null
  valorCertificado: number
  descuentoMateriales: number
  /** Factor configurable por Dueño/Admin (ej. 2.5 = 2.5%) */
  factor: number | null
  /** Estado de pago: false = pendiente, true = pagada */
  pagada: boolean
  /** Fecha en que se marcó como pagada. null si aún está pendiente. */
  fechaPago: Date | null
  /** Mes calculado de fechaPago (ej: "Agosto 2026"). null si pendiente. */
  mesPago: string | null
  elaboradoPorId: string | null
  aprobadoPorId: string | null
  estado: EstadoDocumento
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
  // v1.40.0: sello de última edición (puede faltar en mocks antiguos).
  ultimaEdicionUsuarioId?: string | null
  ultimaEdicionEn?: Date | null
}

export interface CertificacionObraConRelaciones extends CertificacionObra {
  constructorItem?: { id: string; nombre: string } | null
  elaboradoPor?: { id: string; nombre: string } | null
  aprobadoPor?: { id: string; nombre: string } | null
  obra: { id: string; nombre: string }
  objetoObra?: { id: string; nombre: string; numeroContrato: string; constructorContratado: string } | null
  presupuesto?: { id: string } | null
  usuario: { id: string; nombre: string }
  nombreResponsable: string
  // v1.40.0: sello «Última edición» (nombre + momento; null si la
  // certificación aún no ha sido abierta ni modificada con sello).
  nombreUltimaEdicion: string | null
  ultimaEdicionEn: Date | null
  // Campo calculado
  totalFactura: number
  /** valorCalculado = totalFactura * (factor / 100), null si no hay factor */
  valorCalculado: number | null
}

// ===================================================================
// MÓDULO 4: FACTURAS DE SERVICIOS
// ===================================================================

export type CategoriaFacturaServicio =
  | 'ALIMENTACION'
  | 'ALOJAMIENTO'
  | 'TAXICUBA'
  | 'TRANSCARGO'
  | 'EPROB'
  | 'MATERIALES_CONSTRUCCION'
  | 'ESCAMBRAY'

export interface FacturaServicio {
  id: string
  categoria: CategoriaFacturaServicio
  numeroFactura: string
  fecha: Date
  monto: number
  observaciones: string | null
  servicioId: string | null
  estado: EstadoDocumento
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}

export interface FacturaServicioConRelaciones extends FacturaServicio {
  servicio?: { id: string; nombre: string } | null
  usuario: { id: string; nombre: string }
  nombreResponsable: string
}

// ===================================================================
// MÓDULO 7: EXPEDIENTES DE OBRA
// ===================================================================

export type EstadoExpediente = 'ABIERTO' | 'EN_REVISION' | 'CERRADO'

export type TipoDocumentoExpediente =
  | 'CONTRATO'
  | 'SOLICITUD_TRABAJO'
  | 'CERTIFICACION'
  | 'ACTA_INICIO'
  | 'ACTA_INSPECCION'
  | 'ACTA_ENTREGA_RECEPCION'
  | 'PLANO'
  | 'LICENCIA'
  | 'ESPECIFICACION_TECNICA'
  | 'CRONOGRAMA'
  | 'CONTROL_CALIDAD'
  | 'LIBRO_OBRA'
  | 'PRESUPUESTO'
  | 'LIQUIDACION'
  | 'OTRO'
  // === v1.35.0: conformación del expediente (proceso inversionista) ===
  | 'COMUNICACION_ACEPTACION_OFERTA'
  | 'COMUNICACION_NEGACION_OFERTA'
  | 'DICTAMEN_TECNICO'
  | 'ACTA_TRABAJOS_OCULTOS'
  | 'ACTA_PARALIZACION'
  | 'ACTA_REVISION_CERTIFICACION'
  | 'ACTA_TERMINACION_OBRA'
  | 'ACTA_ENTREGA_EXPLOTADOR'

/** Resultado de documentos evaluativos (dictámenes, actas de revisión). */
export type ResultadoDocumento = 'N_A' | 'APROBATORIO' | 'NEGATIVO'

/** Estado de una solicitud de oferta a un constructor (licitación). */
export type EstadoOferta = 'EN_EVALUACION' | 'ACEPTADA' | 'NEGATIVA'

/** Rol de la entidad que designa un representante para la obra. */
export type RolRepresentante = 'INVERSIONISTA' | 'CONSTRUCTOR'

export interface DocumentoExpediente {
  id: string
  expedienteId: string
  tipo: TipoDocumentoExpediente
  titulo: string
  descripcion: string | null
  fecha: Date
  url: string | null
  nombreArchivo: string | null
  // v1.35.0: conformación del expediente
  resultado: ResultadoDocumento
  numero: string | null
  refCertificacionId: string | null
  createdAt: Date
}

/** Solicitud de Oferta presentada a un constructor (v1.35.0). */
export interface SolicitudOfertaItem {
  id: string
  expedienteId: string
  constructorItemId: string | null
  constructorNombre: string
  constructorNit: string | null
  fechaSolicitud: string | null
  fechaOferta: string | null
  valorOfertado: number | null
  plazoOfertado: number | null
  estado: EstadoOferta
  observaciones: string | null
  docUrl: string | null
  docNombre: string | null
  createdAt: string
}

/** Representante designado por inversionista o constructor (v1.35.0). */
export interface RepresentanteDesignadoItem {
  id: string
  expedienteId: string
  rol: RolRepresentante
  entidadItemId: string | null
  entidadNombre: string
  representanteNombre: string
  cargo: string | null
  fechaDesignacion: string | null
  docUrl: string | null
  docNombre: string | null
  observaciones: string | null
  createdAt: string
}

/** Anotación del Libro de Obra (v1.35.0 — Res. 742/2000 MICONS). */
export interface AnotacionLibroObraItem {
  id: string
  expedienteId: string
  folio: number
  fecha: string
  descripcion: string
  realizadaPorNombre: string
  adjuntoUrl: string | null
  adjuntoNombre: string | null
  createdAt: string
}

/**
 * Resultado de una operación que puede fallar.
 * Permite manejar errores de forma tipada sin excepciones.
 */
export type Resultado<T, E = string> =
  | { ok: true; valor: T }
  | { ok: false; error: E }

// ===================================================================
// CARTAS LÍMITES POR ESPECIALIDAD (v1.41.1 — tipos de dominio)
// ===================================================================
// Espejo de los DTO de la API (/api/cartas-limites). Antes vivían en
// '@/data/repositories/cartas-limites' (ruta que solo existe en la
// web): en escritorio se importan desde aquí, capa de dominio.
// ===================================================================

/** Especialidades normalizadas de una carta límite. */
export type EspecialidadCartaLimite =
  | 'ARQUITECTURA'
  | 'ESTRUCTURAL'
  | 'ELECTRICA'
  | 'HIDROSANITARIA'
  | 'CLIMATIZACION'
  | 'VENTILACION'
  | 'COMUNICACIONES'
  | 'GAS'
  | 'URBANISMO'
  | 'ESPECIAL'

/** Partida (ítem) de una carta límite. */
export interface CartaLimiteItemDTO {
  id: string
  codigo: string
  descripcion: string
  unidad: string
  cantidad: number
  precioUnit: number
  valorTotal: number
  orden: number
  observaciones: string | null
}

/** Carta límite por especialidad de un objeto de obra. */
export interface CartaLimiteDTO {
  id: string
  objetoObraId: string
  especialidad: EspecialidadCartaLimite
  codigo: string
  titulo: string
  normaReferencia: string
  valorTotal: number | null
  moneda: string
  fechaEmision: string | null
  elaboradoPor: string | null
  aprobadoPor: string | null
  estado: string
  observaciones: string | null
  ejercicioId: string
  usuarioId: string
  createdAt: string
  updatedAt: string
  items: CartaLimiteItemDTO[]
  valorTotalCalculado: number
}

// ===================================================================
// ÁREAS DE EJECUCIÓN (v1.41.1 — tipos de dominio)
// ===================================================================
// Espejo de los DTO de la API (/api/areas-ejecucion). Antes vivían en
// '@/data/repositories/areas-ejecucion' (ruta que solo existe en la
// web): en escritorio se importan desde aquí, capa de dominio.
// ===================================================================

/** Cantidad de un tipo de trabajo dentro de un área. */
export interface AreaCantidadDTO {
  id: string
  areaId: string
  tipoTrabajo: string
  unidad: string
  cantidad: number
  especialidad: string | null
  partidaCodigo: string | null
  precioUnit: number | null
  valorTotal: number | null
  observaciones: string | null
  orden: number
  createdAt: string
  updatedAt: string
}

/** Área o sub-área del árbol jerárquico de ejecución. */
export interface AreaEjecucionDTO {
  id: string
  objetoObraId: string
  padreId: string | null
  nombre: string
  tipo: string // 'AREA' | 'SUBAREA'
  nivel: number
  orden: number
  descripcion: string | null
  ejercicioId: string
  usuarioId: string
  createdAt: string
  updatedAt: string
  hijos: AreaEjecucionDTO[]
  cantidades: AreaCantidadDTO[]
  /** Calculado: suma de valorTotal de cantidades propias + hijos. */
  valorPropio: number
  valorAcumulado: number
}
