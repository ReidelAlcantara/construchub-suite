// ===================================================================
// COMPOSICIÓN DE DEPENDENCIAS (Dependency Injection)
// ===================================================================
// Este archivo conecta las implementaciones concretas de la capa
// de datos con los casos de uso del dominio. Es el ÚNICO lugar que
// sabe qué implementaciones concretas se usan.
//
// Si en el futuro se cambia Prisma por otra tecnología, solo se
// modifica este archivo y la capa de datos, sin tocar el dominio.
// ===================================================================

import {
  ListarUsuariosActivosUseCase,
  AutenticarUsuarioUseCase,
  CrearUsuarioUseCase,
  ActualizarUsuarioUseCase,
  ListarEjerciciosUseCase,
  CrearEjercicioUseCase,
  ActivarEjercicioUseCase,
  ListarObrasUseCase,
  CrearObraUseCase,
  ActualizarObraUseCase,
  ActualizarCronogramaObjetoUseCase,
  EliminarObraUseCase,
  ListarObjetosObraUseCase,
  CrearObjetoObraUseCase,
  ActualizarObjetoObraUseCase,
  EliminarObjetoObraUseCase,
  ListarConfiguracionUseCase,
  ListarTodaConfiguracionUseCase,
  CrearConfiguracionUseCase,
  ActualizarConfiguracionUseCase,
  EliminarConfiguracionUseCase,
} from '@suite/modulo-construchub/domain/usecases'
import {
  usuarioRepository,
  ejercicioRepository,
  obraRepository,
  objetoObraRepository,
  configuracionRepository,
} from '@gestion/data/repositories'
import { hashearPin, verificarPin } from '@gestion/infraestructura/auth'

// --- Casos de uso de autenticación ---
export const autenticarUsuarioUseCase = new AutenticarUsuarioUseCase(
  usuarioRepository,
  verificarPin,
)

// --- Casos de uso de usuarios ---
export const listarUsuariosActivosUseCase = new ListarUsuariosActivosUseCase(
  usuarioRepository,
)
export const crearUsuarioUseCase = new CrearUsuarioUseCase(
  usuarioRepository,
  hashearPin,
)
export const actualizarUsuarioUseCase = new ActualizarUsuarioUseCase(
  usuarioRepository,
  hashearPin,
  verificarPin,
)

// --- Casos de uso de ejercicios contables ---
export const listarEjerciciosUseCase = new ListarEjerciciosUseCase(
  ejercicioRepository,
)
export const crearEjercicioUseCase = new CrearEjercicioUseCase(
  ejercicioRepository,
)
export const activarEjercicioUseCase = new ActivarEjercicioUseCase(
  ejercicioRepository,
)

// --- Casos de uso de obras ---
export const listarObrasUseCase = new ListarObrasUseCase(obraRepository)
export const crearObraUseCase = new CrearObraUseCase(obraRepository)
export const actualizarObraUseCase = new ActualizarObraUseCase(obraRepository)
export const eliminarObraUseCase = new EliminarObraUseCase(obraRepository)

// --- Casos de uso de objetos de obra ---
export const listarObjetosObraUseCase = new ListarObjetosObraUseCase(
  objetoObraRepository,
)
export const crearObjetoObraUseCase = new CrearObjetoObraUseCase(
  objetoObraRepository,
  obraRepository,
)
export const actualizarObjetoObraUseCase = new ActualizarObjetoObraUseCase(
  objetoObraRepository,
)
export const actualizarCronogramaObjetoUseCase = new ActualizarCronogramaObjetoUseCase(
  objetoObraRepository,
)
export const eliminarObjetoObraUseCase = new EliminarObjetoObraUseCase(
  objetoObraRepository,
)

// --- Casos de uso de configuración (listas desplegables) ---
export const listarConfiguracionUseCase = new ListarConfiguracionUseCase(
  configuracionRepository,
)
export const listarTodaConfiguracionUseCase = new ListarTodaConfiguracionUseCase(
  configuracionRepository,
)
export const crearConfiguracionUseCase = new CrearConfiguracionUseCase(
  configuracionRepository,
)
export const actualizarConfiguracionUseCase = new ActualizarConfiguracionUseCase(
  configuracionRepository,
)
export const eliminarConfiguracionUseCase = new EliminarConfiguracionUseCase(
  configuracionRepository,
)
