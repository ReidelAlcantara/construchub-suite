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
} from '@/domain/usecases'
import { usuarioRepository, ejercicioRepository } from '@/data/repositories'
import { hashearPin, verificarPin } from '@/infrastructure/auth'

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
