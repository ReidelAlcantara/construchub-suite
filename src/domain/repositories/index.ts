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
