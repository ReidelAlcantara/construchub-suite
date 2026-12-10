// ===================================================================
// CAPA DE DOMINIO - Casos de Uso (Use Cases)
// ===================================================================
// Los casos de uso contienen la LÓGICA DE NEGOCIO. Orquestan
// repositorios y aplican reglas del dominio. Son independientes
// del framework web (Next.js) y de la capa de presentación.
// ===================================================================

import type {
  IUsuarioRepository,
  IEjercicioRepository,
  IObraRepository,
  IObjetoObraRepository,
  IConfiguracionRepository,
} from '@/domain/repositories'
import type {
  Usuario,
  UsuarioPublico,
  EjercicioContable,
  RolUsuario,
  SesionUsuario,
  Obra,
  ObraConStats,
  ObjetoObra,
  ObjetoObraConStats,
  ValoresFinancierosObjeto,
  ConfiguracionItem,
  TipoConfiguracion,
} from '@/domain/types'
import { hoyNegocio } from '@/domain/cronograma'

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
    // HASH de un PIN inexistente: se usa para igualar el tiempo de
    // respuesta cuando el usuario NO existe (anti-enumeración por
    // timing). El coste de bcrypt hace viable distinguir ~100 ms.
    const HASH_DUMMY =
      '$2b$10$TklWdw9lSH7zDfp9FsFE9OQPTN5y8rL07ajE7/X3v2DPjhnSUvpPq'

    const usuario = await this.usuarioRepo.obtenerPorId(usuarioId)
    if (!usuario || !usuario.activo) {
      // Igualar timing + error uniforme (no revela la causa real).
      await this.verificarPin(pin, HASH_DUMMY)
      throw new Error('Usuario o PIN incorrectos')
    }

    // El hash se obtiene del repositorio (incluye pinHash internamente).
    // Aquí usamos una propiedad privada que el repositorio expone.
    const pinHash = (usuario as Usuario & { pinHash: string }).pinHash
    const pinValido = await this.verificarPin(pin, pinHash)
    if (!pinValido) {
      throw new Error('Usuario o PIN incorrectos')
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
    private readonly verificarPin: (pin: string, hash: string) => Promise<boolean>,
  ) {}

  async ejecutar(
    id: string,
    input: Partial<{
      nombre: string
      pin: string
      pinActual: string
      rol: RolUsuario
      activo: boolean
    }>,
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

    // Tipo explícito de los datos de actualización (sin depender de Parameters<...>
    // que a veces se infiere como unknown en builds estrictos).
    const datosActualizacion: {
      nombre?: string
      pinHash?: string
      rol?: RolUsuario
      activo?: boolean
    } = {}

    if (input.nombre !== undefined) {
      // Verificar que el nuevo nombre no esté en uso por otro usuario.
      const existente = await this.usuarioRepo.obtenerPorNombre(input.nombre)
      if (existente && existente.id !== id) {
        throw new Error(`Ya existe un usuario con el nombre "${input.nombre}"`)
      }
      datosActualizacion.nombre = input.nombre
    }

    if (input.pin !== undefined) {
      // Protección del dueño: nadie puede cambiar el PIN de un DUEÑO
      // salvo el propio dueño (evita escalada de privilegio vía PIN).
      if (actual.rol === 'DUEÑO' && solicitadoPor.usuarioId !== id) {
        throw new Error('Solo el dueño puede cambiar su propio PIN')
      }

      // SEC-09: cambiar el PIN DE OTRO usuario exige re-autenticarse con el
      // PIN del solicitante. Antes, un ADMINISTRADOR podía fijar el PIN de
      // cualquier USUARIO sin conocer nada y operar como él (suplantación
      // sin trazabilidad real de autor).
      if (solicitadoPor.usuarioId !== id) {
        if (!input.pinActual) {
          throw new Error(
            'Para cambiar el PIN de otro usuario debe confirmar con SU propio PIN actual',
          )
        }
        const solicitante = await this.usuarioRepo.obtenerPorId(solicitadoPor.usuarioId)
        if (!solicitante) {
          throw new Error('Usuario solicitante no encontrado')
        }
        const hashSolicitante = (solicitante as Usuario & { pinHash: string }).pinHash
        const pinSolicitanteValido = await this.verificarPin(input.pinActual, hashSolicitante)
        if (!pinSolicitanteValido) {
          throw new Error('Su PIN actual es incorrecto')
        }
      }

      // Cambio de PIN propio: exigir el PIN vigente como confirmación
      // (protege la cuenta aunque la sesión se vea comprometida).
      if (solicitadoPor.usuarioId === id) {
        if (!input.pinActual) {
          throw new Error('Debe confirmar su PIN actual para poder cambiarlo')
        }
        // El hash se obtiene del repositorio (incluye pinHash internamente),
        // mismo patrón que AutenticarUsuarioUseCase.
        const pinHash = (actual as Usuario & { pinHash: string }).pinHash
        const pinVigenteValido = await this.verificarPin(input.pinActual, pinHash)
        if (!pinVigenteValido) {
          throw new Error('El PIN actual es incorrecto')
        }
      }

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

// ===================================================================
// CASOS DE USO: OBRA
// ===================================================================
// Las obras son globales (no se aíslan por ejercicio contable).
// ===================================================================

// -------------------------------------------------------------------
// Caso de uso: Listar obras (con stats del ejercicio activo)
// -------------------------------------------------------------------
export class ListarObrasUseCase {
  constructor(private readonly obraRepo: IObraRepository) {}

  async ejecutar(sesion: SesionUsuario): Promise<ObraConStats[]> {
    if (!sesion.ejercicioId) {
      throw new Error('No hay un ejercicio contable activo')
    }
    // Todos los usuarios ven las mismas obras.
    // El aislamiento es por ejercicio contable, no por usuario.
    return this.obraRepo.listar(sesion.ejercicioId)
  }
}

// -------------------------------------------------------------------
// Caso de uso: Crear obra
// -------------------------------------------------------------------
export class CrearObraUseCase {
  constructor(private readonly obraRepo: IObraRepository) {}

  async ejecutar(
    input: {
      nombre: string
      instalacionHotelera: string
      cadenaHotelera: string
      habitacionesTotales: number
    },
    solicitadoPor: SesionUsuario,
  ): Promise<Obra> {
    // Regla de negocio: cualquier usuario autenticado puede crear obras.
    // (El dueño definirá posteriormente si restringe esto por rol.)

    // Validaciones de entrada.
    if (!input.nombre || input.nombre.trim().length < 3) {
      throw new Error('El nombre de la obra debe tener al menos 3 caracteres')
    }
    if (!input.instalacionHotelera || input.instalacionHotelera.trim().length < 3) {
      throw new Error('La instalación hotelera es obligatoria')
    }
    if (!input.cadenaHotelera || input.cadenaHotelera.trim().length < 2) {
      throw new Error('La cadena hotelera es obligatoria')
    }
    if (
      !Number.isInteger(input.habitacionesTotales) ||
      input.habitacionesTotales < 0
    ) {
      // v1.43.0: 0 es válido (campo opcional en el formulario).
      throw new Error('El número de habitaciones debe ser un entero de 0 o más')
    }

    return this.obraRepo.crear({
      nombre: input.nombre.trim(),
      instalacionHotelera: input.instalacionHotelera.trim(),
      cadenaHotelera: input.cadenaHotelera.trim(),
      habitacionesTotales: input.habitacionesTotales,
      usuarioId: solicitadoPor.usuarioId,
      // v1.42.0: la obra se crea GLOBAL (visible en todos los
      // ejercicios). El ejercicio activo solo se exige como contexto
      // de escritura (SEC-03), no para aislar la obra.
      ejercicioId: null,
    })
  }
}

// -------------------------------------------------------------------
// Caso de uso: Actualizar obra
// -------------------------------------------------------------------
export class ActualizarObraUseCase {
  constructor(private readonly obraRepo: IObraRepository) {}

  async ejecutar(
    id: string,
    input: Partial<{
      nombre: string
      instalacionHotelera: string
      cadenaHotelera: string
      habitacionesTotales: number
    }>,
    solicitadoPor: SesionUsuario,
  ): Promise<Obra> {
    const obra = await this.obraRepo.obtenerPorId(id)
    if (!obra) {
      throw new Error('Obra no encontrada')
    }

    // Todos los usuarios pueden editar obras (mismos datos compartidos).
    // Validaciones de campos si están presentes.
    if (input.nombre !== undefined && input.nombre.trim().length < 3) {
      throw new Error('El nombre de la obra debe tener al menos 3 caracteres')
    }
    if (
      input.habitacionesTotales !== undefined &&
      (!Number.isInteger(input.habitacionesTotales) || input.habitacionesTotales < 0)
    ) {
      throw new Error('El número de habitaciones debe ser un entero de 0 o más')
    }

    return this.obraRepo.actualizar(id, input)
  }
}

// -------------------------------------------------------------------
// Caso de uso: Actualizar cronograma de ejecución de un OBJETO de obra
// -------------------------------------------------------------------
// v1.19.0 — Gestiona el plazo del objeto (fecha de inicio y fecha de
// terminación) y el marcador de objeto terminado con su fecha real.
// La obra NO registra cronograma propio: consolida el de sus objetos.
//
// Reglas:
//   - La fecha de terminación no puede ser anterior a la de inicio.
//   - Al marcar terminada=true se registra la fecha real de
//     terminación (obligatoria; por defecto HOY si no viene).
//   - Al marcar terminada=false se limpia la fecha real (reabrir).
//   - Las fechas llegan como "YYYY-MM-DD" y se normalizan a
//     medianoche UTC para contar días de calendario.
// -------------------------------------------------------------------
export class ActualizarCronogramaObjetoUseCase {
  constructor(private readonly objetoRepo: IObjetoObraRepository) {}

  async ejecutar(
    id: string,
    input: {
      fechaInicio?: string | null
      fechaFin?: string | null
      terminada?: boolean
      fechaFinReal?: string | null
    },
    _solicitadoPor: SesionUsuario,
  ): Promise<ObjetoObra> {
    const objeto = await this.objetoRepo.obtenerPorId(id)
    if (!objeto) {
      throw new Error('Objeto de obra no encontrado')
    }

    const cambios: Partial<{
      fechaInicio: Date | null
      fechaFin: Date | null
      terminada: boolean
      fechaFinReal: Date | null
    }> = {}

    // --- Plazo: fecha de inicio ---
    if (input.fechaInicio !== undefined) {
      cambios.fechaInicio = input.fechaInicio ? parsearFecha(input.fechaInicio) : null
    }

    // --- Plazo: fecha de terminación ---
    if (input.fechaFin !== undefined) {
      cambios.fechaFin = input.fechaFin ? parsearFecha(input.fechaFin) : null
    }

    // Coherencia del plazo: el fin no puede ser anterior al inicio.
    const inicioFinal = cambios.fechaInicio !== undefined ? cambios.fechaInicio : objeto.fechaInicio
    const finFinal = cambios.fechaFin !== undefined ? cambios.fechaFin : objeto.fechaFin
    if (inicioFinal && finFinal && finFinal.getTime() < inicioFinal.getTime()) {
      throw new Error('La fecha de terminación no puede ser anterior a la fecha de inicio')
    }

    // --- Marcador de objeto terminado ---
    if (input.terminada !== undefined) {
      if (input.terminada) {
        // Fecha real de terminación: la que viene u HOY por defecto.
        const fechaReal =
          input.fechaFinReal !== undefined && input.fechaFinReal !== null
            ? parsearFecha(input.fechaFinReal)
            : hoyNegocio()
        cambios.fechaFinReal = fechaReal
        cambios.terminada = true
      } else {
        // Reabrir el objeto: se limpia la fecha real de terminación.
        cambios.terminada = false
        cambios.fechaFinReal = null
      }
    } else if (input.fechaFinReal !== undefined) {
      // Ajuste de la fecha real sin cambiar el marcador (objeto terminado).
      cambios.fechaFinReal = input.fechaFinReal ? parsearFecha(input.fechaFinReal) : null
    }

    return this.objetoRepo.actualizar(id, cambios)
  }
}

/**
 * Convierte "YYYY-MM-DD" (o ISO completo) en Date a medianoche UTC.
 * Lanza error descriptivo si el formato es inválido.
 */
function parsearFecha(valor: string): Date {
  const soloFecha = /^\d{4}-\d{2}-\d{2}$/.test(valor) ? `${valor}T00:00:00.000Z` : valor
  const d = new Date(soloFecha)
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Fecha inválida: "${valor}" (use el formato AAAA-MM-DD)`)
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

// -------------------------------------------------------------------
// Caso de uso: Eliminar obra
// -------------------------------------------------------------------
export class EliminarObraUseCase {
  constructor(private readonly obraRepo: IObraRepository) {}

  async ejecutar(id: string, solicitadoPor: SesionUsuario): Promise<void> {
    // Todos los usuarios pueden eliminar obras.
    const obra = await this.obraRepo.obtenerPorId(id)
    if (!obra) {
      throw new Error('Obra no encontrada')
    }

    await this.obraRepo.eliminar(id)
  }
}

// ===================================================================
// CASOS DE USO: OBJETO DE OBRA
// ===================================================================
// Los objetos SÍ se aíslan por ejercicio contable (año).
// ===================================================================

// -------------------------------------------------------------------
// Caso de uso: Listar objetos de una obra en el ejercicio activo
// -------------------------------------------------------------------
export class ListarObjetosObraUseCase {
  constructor(private readonly objetoRepo: IObjetoObraRepository) {}

  async ejecutar(
    obraId: string,
    sesion: SesionUsuario,
  ): Promise<ObjetoObraConStats[]> {
    if (!sesion.ejercicioId) {
      throw new Error('No hay un ejercicio contable activo')
    }
    return this.objetoRepo.listarPorObraYEjercicio(obraId, sesion.ejercicioId)
  }
}

// -------------------------------------------------------------------
// Caso de uso: Crear objeto de obra
// -------------------------------------------------------------------
export class CrearObjetoObraUseCase {
  constructor(
    private readonly objetoRepo: IObjetoObraRepository,
    private readonly obraRepo: IObraRepository,
  ) {}

  async ejecutar(
    input: {
      nombre: string
      constructorContratado: string
      numeroContrato: string
      constructorNit?: string | null
      entidadInversionistaNombre?: string | null
      entidadInversionistaNit?: string | null
      obraId: string
      valoresFinancieros?: Partial<ValoresFinancierosObjeto>
    },
    solicitadoPor: SesionUsuario,
  ): Promise<ObjetoObra> {
    if (!solicitadoPor.ejercicioId) {
      throw new Error('No hay un ejercicio contable activo')
    }

    // Validaciones de entrada.
    if (!input.nombre || input.nombre.trim().length < 3) {
      throw new Error('El nombre del objeto debe tener al menos 3 caracteres')
    }
    if (!input.constructorContratado || input.constructorContratado.trim().length < 3) {
      throw new Error('El constructor contratado es obligatorio')
    }
    if (!input.numeroContrato || input.numeroContrato.trim().length < 1) {
      throw new Error('El número de contrato es obligatorio')
    }

    // Validar valores financieros (si están presentes, deben ser >= 0).
    const valoresSanitizados = sanitizarValoresFinancieros(input.valoresFinancieros)

    // Verificar que la obra existe.
    const obra = await this.obraRepo.obtenerPorId(input.obraId)
    if (!obra) {
      throw new Error('La obra indicada no existe')
    }

    return this.objetoRepo.crear({
      nombre: input.nombre.trim(),
      constructorContratado: input.constructorContratado.trim(),
      numeroContrato: input.numeroContrato.trim(),
      constructorNit: input.constructorNit?.trim() || null,
      entidadInversionistaNombre: input.entidadInversionistaNombre?.trim() || null,
      entidadInversionistaNit: input.entidadInversionistaNit?.trim() || null,
      obraId: input.obraId,
      ejercicioId: solicitadoPor.ejercicioId,
      usuarioId: solicitadoPor.usuarioId,
      valoresFinancieros: valoresSanitizados,
    })
  }
}

// -------------------------------------------------------------------
// Caso de uso: Actualizar objeto de obra
// -------------------------------------------------------------------
export class ActualizarObjetoObraUseCase {
  constructor(private readonly objetoRepo: IObjetoObraRepository) {}

  async ejecutar(
    id: string,
    input: Partial<{
      nombre: string
      constructorContratado: string
      numeroContrato: string
      constructorNit: string | null
      entidadInversionistaNombre: string | null
      entidadInversionistaNit: string | null
      valoresFinancieros: Partial<ValoresFinancierosObjeto>
    }>,
    solicitadoPor: SesionUsuario,
  ): Promise<ObjetoObra> {
    const objeto = await this.objetoRepo.obtenerPorId(id)
    if (!objeto) {
      throw new Error('Objeto de obra no encontrado')
    }

    // Todos los usuarios pueden editar objetos.

    // Sanitizar valores financieros si están presentes.
    const inputSanitizado: typeof input = { ...input }
    if (input.valoresFinancieros) {
      inputSanitizado.valoresFinancieros = sanitizarValoresFinancieros(input.valoresFinancieros)
    }

    return this.objetoRepo.actualizar(id, inputSanitizado)
  }
}

// -------------------------------------------------------------------
// Helper: sanitiza y valida los valores financieros.
// Convierte undefined → null (para indicar "no especificado") y
// valida que los números sean >= 0.
// -------------------------------------------------------------------
function sanitizarValoresFinancieros(
  valores?: Partial<ValoresFinancierosObjeto>,
): Partial<ValoresFinancierosObjeto> {
  if (!valores) return {}

  const campos: (keyof ValoresFinancierosObjeto)[] = [
    'valorContratoInicial',
    'suplemento1',
    'suplemento2',
    'suplemento3',
    'suplemento4',
  ]

  const resultado: Partial<ValoresFinancierosObjeto> = {}
  for (const campo of campos) {
    const valor = valores[campo]
    if (valor === undefined) continue // no se envió, no se modifica
    if (valor === null) {
      // Cast a string: garantiza que campo sea tratado como clave string
      // (los campos de ValoresFinancierosObjeto son todos strings).
      resultado[campo as keyof ValoresFinancierosObjeto] = null
      continue
    }
    const num = typeof valor === 'string' ? parseFloat(valor) : valor
    if (Number.isNaN(num)) {
      throw new Error(`El valor de ${String(campo)} no es un número válido`)
    }
    if (num < 0) {
      throw new Error(`El valor de ${String(campo)} no puede ser negativo`)
    }
    resultado[campo as keyof ValoresFinancierosObjeto] = num
  }
  return resultado
}

// -------------------------------------------------------------------
// Caso de uso: Eliminar objeto de obra
// -------------------------------------------------------------------
export class EliminarObjetoObraUseCase {
  constructor(private readonly objetoRepo: IObjetoObraRepository) {}

  async ejecutar(id: string, solicitadoPor: SesionUsuario): Promise<void> {
    const objeto = await this.objetoRepo.obtenerPorId(id)
    if (!objeto) {
      throw new Error('Objeto de obra no encontrado')
    }

    // Todos los usuarios pueden eliminar objetos.

    await this.objetoRepo.eliminar(id)
  }
}

// ===================================================================
// CASOS DE USO: CONFIGURACIÓN (listas desplegables)
// ===================================================================
// Gestión de las listas preconfiguradas (constructores, clientes,
// personas, servicios) que se usan en toda la aplicación.
// ===================================================================

// -------------------------------------------------------------------
// Caso de uso: Listar items por tipo
// -------------------------------------------------------------------
export class ListarConfiguracionUseCase {
  constructor(private readonly configRepo: IConfiguracionRepository) {}

  async ejecutar(
    tipo: TipoConfiguracion,
    sesion: SesionUsuario,
  ): Promise<ConfiguracionItem[]> {
    if (!sesion.ejercicioId) {
      throw new Error('No hay un ejercicio contable activo')
    }
    return this.configRepo.listarPorTipo(tipo, sesion.ejercicioId)
  }
}

// -------------------------------------------------------------------
// Caso de uso: Listar todos los items del ejercicio
// -------------------------------------------------------------------
export class ListarTodaConfiguracionUseCase {
  constructor(private readonly configRepo: IConfiguracionRepository) {}

  async ejecutar(sesion: SesionUsuario): Promise<ConfiguracionItem[]> {
    if (!sesion.ejercicioId) {
      throw new Error('No hay un ejercicio contable activo')
    }
    return this.configRepo.listarTodos(sesion.ejercicioId)
  }
}

// -------------------------------------------------------------------
// Caso de uso: Crear item de configuración
// -------------------------------------------------------------------
export class CrearConfiguracionUseCase {
  constructor(private readonly configRepo: IConfiguracionRepository) {}

  async ejecutar(
    input: {
      tipo: TipoConfiguracion
      nombre: string
      nit?: string | null
      factor?: number | null
      descripcion?: string
    },
    solicitadoPor: SesionUsuario,
  ): Promise<ConfiguracionItem> {
    if (!solicitadoPor.ejercicioId) {
      throw new Error('No hay un ejercicio contable activo')
    }

    // Validaciones.
    if (!input.nombre || input.nombre.trim().length < 2) {
      throw new Error('El nombre debe tener al menos 2 caracteres')
    }

    return this.configRepo.crear({
      tipo: input.tipo,
      nombre: input.nombre.trim(),
      nit: input.nit?.trim() || null,
      factor: input.factor ?? null,
      descripcion: input.descripcion?.trim() ?? null,
      ejercicioId: solicitadoPor.ejercicioId,
      usuarioId: solicitadoPor.usuarioId,
    })
  }
}

// -------------------------------------------------------------------
// Caso de uso: Actualizar item de configuración
// -------------------------------------------------------------------
export class ActualizarConfiguracionUseCase {
  constructor(private readonly configRepo: IConfiguracionRepository) {}

  async ejecutar(
    id: string,
    input: Partial<{ nombre: string; nit: string | null; factor: number | null; descripcion: string; activo: boolean }>,
  ): Promise<ConfiguracionItem> {
    if (input.nombre !== undefined && input.nombre.trim().length < 2) {
      throw new Error('El nombre debe tener al menos 2 caracteres')
    }
    return this.configRepo.actualizar(id, input)
  }
}

// -------------------------------------------------------------------
// Caso de uso: Eliminar item de configuración
// -------------------------------------------------------------------
export class EliminarConfiguracionUseCase {
  constructor(private readonly configRepo: IConfiguracionRepository) {}

  async ejecutar(id: string): Promise<void> {
    await this.configRepo.eliminar(id)
  }
}
