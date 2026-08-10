// ===================================================================
// CAPA DE DOMINIO - Tipos compartidos
// ===================================================================
// Estos tipos representan las entidades centrales del negocio,
// independientes de cualquier framework o base de datos.
// Cualquier referencia a Prisma, Next.js, etc. está PROHIBIDA aquí.
// ===================================================================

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
// Una obra es una entidad GLOBAL: se crea una vez y es válida para
// todos los ejercicios contables (años). NO se aísla por año.
// Pertenece a un usuario responsable.
// ===================================================================

export interface Obra {
  id: string
  nombre: string
  instalacionHotelera: string
  cadenaHotelera: string
  habitacionesTotales: number
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}

/**
 * Obra con datos adicionales para listados (nombre del responsable,
 * cantidad de objetos en el ejercicio activo, etc.).
 */
export interface ObraConStats extends Obra {
  nombreResponsable: string
  totalObjetosEnEjercicio: number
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
  obraId: string
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}

/**
 * ObjetoObra con campos calculados (no almacenados en BD).
 * Se calculan en runtime a partir de los valores financieros.
 */
export interface ObjetoObraConStats extends ObjetoObra {
  nombreObra: string
  nombreResponsable: string
  ejercicioAnio: number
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
  | 'ELABORADO_POR'
  | 'APROBADO_POR'
  | 'ENTREGADO_A'
  | 'SOLICITADO_POR'
  | 'SERVICIO'

export interface ConfiguracionItem {
  id: string
  tipo: TipoConfiguracion
  nombre: string
  descripcion: string | null
  activo: boolean
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}

/**
 * Resultado de una operación que puede fallar.
 * Permite manejar errores de forma tipada sin excepciones.
 */
export type Resultado<T, E = string> =
  | { ok: true; valor: T }
  | { ok: false; error: E }
