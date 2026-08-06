// ===================================================================
// CAPA DE DOMINIO - Casos de Uso (Use Cases)
// ===================================================================
// Los casos de uso contienen la LÓGICA DE NEGOCIO. Orquestan
// repositorios y aplican reglas del dominio. Son independientes
// del framework web (Next.js) y de la capa de presentación.
// ===================================================================

import type { IUsuarioRepository, IEjercicioRepository } from '../repositories'
import type { Usuario, UsuarioPublico, EjercicioContable, RolUsuario, SesionUsuario } from '../types'

// -------------------------------------------------------------------
// Caso de uso: Listar usuarios activos (para la pantalla de acceso)
// -------------------------------------------------------------------
export class ListarUsuariosActivosUseCase {
  constructor(private readonly usuarioRepo: IUsuarioRepository) {}

  async ejecutar(): Promise<UsuarioPublico[]> {
    return this.usuarioRepo.listarActivos()
  }
}

// -------------------------------------------------------------------
// Caso de uso: Autenticar usuario con PIN
// -------------------------------------------------------------------
export class AutenticarUsuarioUseCase {
  constructor(
    private readonly usuarioRepo: IUsuarioRepository,
    private readonly verificarPin: (pin: string, hash: string) => Promise<boolean>,
  ) {}

  /**
   * Valida que el usuario existe, está activo y el PIN es correcto.
   * Devuelve el usuario sin el hash, o lanza un error descriptivo.
   */
  async ejecutar(usuarioId: string, pin: string): Promise<Usuario> {
    const usuario = await this.usuarioRepo.obtenerPorId(usuarioId)
    if (!usuario) {
      throw new Error('Usuario no encontrado')
    }
    if (!usuario.activo) {
      throw new Error('El usuario está desactivado. Contacte al administrador.')
    }

    // El hash se obtiene del repositorio (incluye pinHash internamente).
    // Aquí usamos una propiedad privada que el repositorio expone.
    const pinHash = (usuario as Usuario & { pinHash: string }).pinHash
    const pinValido = await this.verificarPin(pin, pinHash)
    if (!pinValido) {
      throw new Error('PIN incorrecto')
    }

    return usuario
  }
}

// -------------------------------------------------------------------
// Caso de uso: Crear usuario (solo Dueño o Administrador)
// -------------------------------------------------------------------
export class CrearUsuarioUseCase {
  constructor(
    private readonly usuarioRepo: IUsuarioRepository,
    private readonly hashearPin: (pin: string) => Promise<string>,
  ) {}

  async ejecutar(input: {
    nombre: string
    pin: string
    rol: RolUsuario
    solicitadoPor: SesionUsuario
  }): Promise<Usuario> {
    // Regla de negocio: solo DUEÑO y ADMINISTRADOR pueden crear usuarios.
    if (input.solicitadoPor.rol === 'USUARIO') {
      throw new Error('No tiene permisos para crear usuarios')
    }

    // Regla de negocio: solo el DUEÑO puede crear otros dueños o administradores.
    if (
      input.rol !== 'USUARIO' &&
      input.solicitadoPor.rol !== 'DUEÑO'
    ) {
      throw new Error('Solo el dueño puede crear usuarios con rol administrativo')
    }

    // Regla de negocio: el PIN debe tener al menos 4 dígitos.
    if (!/^\d{4,8}$/.test(input.pin)) {
      throw new Error('El PIN debe tener entre 4 y 8 dígitos numéricos')
    }

    // Verificar que el nombre no esté en uso.
    const existente = await this.usuarioRepo.obtenerPorNombre(input.nombre)
    if (existente) {
      throw new Error(`Ya existe un usuario con el nombre "${input.nombre}"`)
    }

    const pinHash = await this.hashearPin(input.pin)
    return this.usuarioRepo.crear({
      nombre: input.nombre,
      pinHash,
      rol: input.rol,
    })
  }
}

// -------------------------------------------------------------------
// Caso de uso: Actualizar usuario
// -------------------------------------------------------------------
export class ActualizarUsuarioUseCase {
  constructor(
    private readonly usuarioRepo: IUsuarioRepository,
    private readonly hashearPin: (pin: string) => Promise<string>,
  ) {}

  async ejecutar(
    id: string,
    input: Partial<{ nombre: string; pin: string; rol: RolUsuario; activo: boolean }>,
    solicitadoPor: SesionUsuario,
  ): Promise<Usuario> {
    if (solicitadoPor.rol === 'USUARIO') {
      throw new Error('No tiene permisos para actualizar usuarios')
    }

    const actual = await this.usuarioRepo.obtenerPorId(id)
    if (!actual) {
      throw new Error('Usuario no encontrado')
    }

    // Proteger al dueño: no se puede cambiar su rol ni desactivarlo.
    if (actual.rol === 'DUEÑO') {
      if (input.rol && input.rol !== 'DUEÑO') {
        throw new Error('No se puede cambiar el rol del dueño')
      }
      if (input.activo === false) {
        throw new Error('No se puede desactivar al dueño de la plataforma')
      }
    }

    const datosActualizacion: Parameters<IUsuarioRepository['actualizar']>[1] = {}

    if (input.nombre !== undefined) {
      // Verificar que el nuevo nombre no esté en uso por otro usuario.
      const existente = await this.usuarioRepo.obtenerPorNombre(input.nombre)
      if (existente && existente.id !== id) {
        throw new Error(`Ya existe un usuario con el nombre "${input.nombre}"`)
      }
      datosActualizacion.nombre = input.nombre
    }

    if (input.pin !== undefined) {
      if (!/^\d{4,8}$/.test(input.pin)) {
        throw new Error('El PIN debe tener entre 4 y 8 dígitos numéricos')
      }
      datosActualizacion.pinHash = await this.hashearPin(input.pin)
    }

    if (input.rol !== undefined) {
      if (input.rol !== 'USUARIO' && solicitadoPor.rol !== 'DUEÑO') {
        throw new Error('Solo el dueño puede asignar roles administrativos')
      }
      datosActualizacion.rol = input.rol
    }

    if (input.activo !== undefined) {
      datosActualizacion.activo = input.activo
    }

    return this.usuarioRepo.actualizar(id, datosActualizacion)
  }
}

// -------------------------------------------------------------------
// Caso de uso: Listar ejercicios contables
// -------------------------------------------------------------------
export class ListarEjerciciosUseCase {
  constructor(private readonly ejercicioRepo: IEjercicioRepository) {}

  async ejecutar(): Promise<EjercicioContable[]> {
    return this.ejercicioRepo.listar()
  }
}

// -------------------------------------------------------------------
// Caso de uso: Crear ejercicio contable
// -------------------------------------------------------------------
export class CrearEjercicioUseCase {
  constructor(private readonly ejercicioRepo: IEjercicioRepository) {}

  async ejecutar(input: { anio: number; nombre?: string }, solicitadoPor: SesionUsuario): Promise<EjercicioContable> {
    if (solicitadoPor.rol !== 'DUEÑO' && solicitadoPor.rol !== 'ADMINISTRADOR') {
      throw new Error('No tiene permisos para crear ejercicios contables')
    }

    if (input.anio < 2000 || input.anio > 2100) {
      throw new Error('El año del ejercicio no es válido')
    }

    const existente = await this.ejercicioRepo.obtenerPorAnio(input.anio)
    if (existente) {
      throw new Error(`Ya existe un ejercicio contable para el año ${input.anio}`)
    }

    return this.ejercicioRepo.crear({
      anio: input.anio,
      nombre: input.nombre ?? `Ejercicio ${input.anio}`,
    })
  }
}

// -------------------------------------------------------------------
// Caso de uso: Activar ejercicio contable
// -------------------------------------------------------------------
export class ActivarEjercicioUseCase {
  constructor(private readonly ejercicioRepo: IEjercicioRepository) {}

  async ejecutar(id: string, solicitadoPor: SesionUsuario): Promise<EjercicioContable> {
    if (solicitadoPor.rol !== 'DUEÑO' && solicitadoPor.rol !== 'ADMINISTRADOR') {
      throw new Error('No tiene permisos para activar ejercicios contables')
    }

    const ejercicio = await this.ejercicioRepo.obtenerPorId(id)
    if (!ejercicio) {
      throw new Error('Ejercicio contable no encontrado')
    }
    if (ejercicio.cerrado) {
      throw new Error('No se puede activar un ejercicio cerrado')
    }

    return this.ejercicioRepo.activar(id)
  }
}
