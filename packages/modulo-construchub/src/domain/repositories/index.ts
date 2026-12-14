// ===================================================================
// CAPA DE DOMINIO - Interfaces de Repositorios
// ===================================================================
// Los repositorios definen CONTRATOS que la capa de datos debe
// implementar. Esto permite desacoplar la lógica de negocio de
// la tecnología de persistencia (Prisma, Neon, etc.).
// ===================================================================

import type {
  Usuario,
  UsuarioPublico,
  EjercicioContable,
  RolUsuario,
  Obra,
  ObraConStats,
  ObjetoObra,
  ObjetoObraConStats,
  ValoresFinancierosObjeto,
  ConfiguracionItem,
  TipoConfiguracion,
} from '../types'

/**
 * Repositorio de usuarios. Define las operaciones de persistencia
 * disponibles para la entidad Usuario.
 */
export interface IUsuarioRepository {
  /** Lista los usuarios activos para mostrar en la pantalla de acceso. */
  listarActivos(): Promise<UsuarioPublico[]>

  /** Busca un usuario por su ID (incluye el hash del PIN). */
  obtenerPorId(id: string): Promise<Usuario | null>

  /** Busca un usuario por su nombre (incluye el hash del PIN). */
  obtenerPorNombre(nombre: string): Promise<Usuario | null>

  /** Crea un nuevo usuario. El PIN ya debe venir hasheado. */
  crear(input: {
    nombre: string
    pinHash: string
    rol: RolUsuario
  }): Promise<Usuario>

  /** Actualiza los datos de un usuario existente. */
  actualizar(
    id: string,
    input: Partial<{ nombre: string; pinHash: string; rol: RolUsuario; activo: boolean }>,
  ): Promise<Usuario>

  /** Elimina un usuario (solo si no tiene datos asociados). */
  eliminar(id: string): Promise<void>

  /** Cuenta el total de usuarios por rol (para el panel administrativo). */
  contarPorRol(): Promise<{ rol: RolUsuario; total: number }[]>
}

/**
 * Repositorio de ejercicios contables.
 */
export interface IEjercicioRepository {
  /** Lista todos los ejercicios contables ordenados por año descendente. */
  listar(): Promise<EjercicioContable[]>

  /** Obtiene el ejercicio activo actualmente (solo puede haber uno). */
  obtenerActivo(): Promise<EjercicioContable | null>

  /** Busca un ejercicio por su ID. */
  obtenerPorId(id: string): Promise<EjercicioContable | null>

  /** Busca un ejercicio por su año. */
  obtenerPorAnio(anio: number): Promise<EjercicioContable | null>

  /** Crea un nuevo ejercicio contable. */
  crear(input: { anio: number; nombre: string }): Promise<EjercicioContable>

  /** Activa un ejercicio y desactiva los demás. */
  activar(id: string): Promise<EjercicioContable>

  /** Marca un ejercicio como cerrado (no admite cambios). */
  cerrar(id: string): Promise<EjercicioContable>
}

// ===================================================================
// REPOSITORIO: Obra
// ===================================================================
// Las obras se aíslan por ejercicio contable.
// ===================================================================

export interface IObraRepository {
  /**
   * Lista las obras del ejercicio indicado con estadísticas.
   */
  listar(ejercicioId: string): Promise<ObraConStats[]>

  /**
   * Lista las obras con paginación server-side.
   * @param ejercicioId Ejercicio contable activo
   * @param options Paginación: page (1-indexed), pageSize (default 20),
   *                busqueda (filtro por nombre), orden
   * @returns { items, total, page, pageSize, totalPages }
   */
  listarPaginado(
    ejercicioId: string,
    options?: {
      page?: number
      pageSize?: number
      busqueda?: string
    },
  ): Promise<{
    items: ObraConStats[]
    total: number
    page: number
    pageSize: number
    totalPages: number
  }>

  /** Lista las obras creadas por un usuario específico. */
  listarPorUsuario(usuarioId: string, ejercicioId: string): Promise<ObraConStats[]>

  /** Busca una obra por su ID. */
  obtenerPorId(id: string): Promise<Obra | null>

  /** Crea una nueva obra. */
  crear(input: {
    nombre: string
    instalacionHotelera: string
    cadenaHotelera: string
    habitacionesTotales: number
    usuarioId: string
    /**
     * v1.42.0: ejercicio de origen (referencia) o null para crear la
     * obra como GLOBAL. Las obras son globales: se registran una vez
     * y son visibles en todos los ejercicios.
     */
    ejercicioId?: string | null
  }): Promise<Obra>

  /** Actualiza los datos de una obra (el cronograma se gestiona por objeto). */
  actualizar(
    id: string,
    input: Partial<{
      nombre: string
      instalacionHotelera: string
      cadenaHotelera: string
      habitacionesTotales: number
    }>,
  ): Promise<Obra>

  /**
   * v1.39.0: estampa la "última edición" de la obra (usuario + momento).
   * Lo llaman la ruta de APERTURA (al abrir la obra) y las rutas de
   * mutación (editar obra, restaurar) tras completar la operación.
   */
  registrarUltimaEdicion(obraId: string, usuarioId: string): Promise<void>

  /** Elimina una obra (cascadea a sus objetos). */
  eliminar(id: string): Promise<void>
}

// ===================================================================
// REPOSITORIO: ObjetoObra
// ===================================================================
// Los objetos SÍ se aíslan por ejercicio contable.
// ===================================================================

export interface IObjetoObraRepository {
  /**
   * Lista los objetos de una obra en un ejercicio específico.
   * Esto garantiza el aislamiento: cada año muestra solo sus objetos.
   */
  listarPorObraYEjercicio(obraId: string, ejercicioId: string): Promise<ObjetoObraConStats[]>

  /**
   * Lista los objetos de una obra con paginación server-side.
   */
  listarPaginadoPorObraYEjercicio(
    obraId: string,
    ejercicioId: string,
    options?: {
      page?: number
      pageSize?: number
      busqueda?: string
    },
  ): Promise<{
    items: ObjetoObraConStats[]
    total: number
    page: number
    pageSize: number
    totalPages: number
  }>

  /** Busca un objeto por su ID. */
  obtenerPorId(id: string): Promise<ObjetoObra | null>

  /** Crea un nuevo objeto de obra asociado a un ejercicio contable. */
  crear(input: {
    nombre: string
    constructorContratado: string
    numeroContrato: string
    constructorNit?: string | null
    entidadInversionistaNombre?: string | null
    entidadInversionistaNit?: string | null
    obraId: string
    ejercicioId: string
    usuarioId: string
    valoresFinancieros?: Partial<ValoresFinancierosObjeto>
  }): Promise<ObjetoObra>

  /** Actualiza los datos de un objeto (valores financieros y cronograma). */
  actualizar(
    id: string,
    input: Partial<{
      nombre: string
      constructorContratado: string
      numeroContrato: string
      constructorNit: string | null
      entidadInversionistaNombre: string | null
      entidadInversionistaNit: string | null
      valoresFinancieros: Partial<ValoresFinancierosObjeto>
      fechaInicio: Date | null
      fechaFin: Date | null
      terminada: boolean
      fechaFinReal: Date | null
    }>,
  ): Promise<ObjetoObra>

  /** Elimina un objeto de obra. */
  eliminar(id: string): Promise<void>

  /**
   * v1.39.0: estampa la "última edición" del objeto Y de su obra madre
   * (usuario + momento). Lo llaman la ruta de APERTURA del objeto y las
   * rutas de mutación (editar objeto, cronograma, restaurar, eliminar).
   */
  registrarUltimaEdicion(objetoId: string, usuarioId: string): Promise<void>
}

// ===================================================================
// REPOSITORIO: Configuración (listas desplegables)
// ===================================================================
// Permite gestionar las listas preconfiguradas que se usan en toda
// la app: constructores, clientes, personas (elaborado/aprobado por),
// servicios, etc. Cada lista está aislada por ejercicio contable.
// ===================================================================

export interface IConfiguracionRepository {
  /** Lista los items activos de un tipo específico en el ejercicio activo. */
  listarPorTipo(tipo: TipoConfiguracion, ejercicioId: string): Promise<ConfiguracionItem[]>

  /** Lista todos los items del ejercicio activo (todos los tipos). */
  listarTodos(ejercicioId: string): Promise<ConfiguracionItem[]>

  /** Crea un nuevo item de configuración. */
  crear(input: {
    tipo: TipoConfiguracion
    nombre: string
    nit?: string | null
    factor?: number | null
    descripcion: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<ConfiguracionItem>

  /** Actualiza un item de configuración. */
  actualizar(
    id: string,
    input: Partial<{ nombre: string; nit: string | null; factor: number | null; descripcion: string; activo: boolean }>,
  ): Promise<ConfiguracionItem>

  /** Elimina un item de configuración. */
  eliminar(id: string): Promise<void>
}
