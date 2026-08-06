// ===================================================================
// CAPA DE DATOS - Implementación de Repositorios con Prisma
// ===================================================================
// Esta capa IMPLEMENTA las interfaces definidas en el dominio.
// Es la única parte del código que conoce Prisma y la estructura
// física de la base de datos. Cualquier cambio de ORM solo afecta
// a este archivo.
// ===================================================================

import { db } from '@/lib/db'
import type {
  IUsuarioRepository,
  IEjercicioRepository,
} from '@/domain/repositories'
import type {
  Usuario,
  UsuarioPublico,
  EjercicioContable,
  RolUsuario,
} from '@/domain/types'

// -------------------------------------------------------------------
// Mapeadores: convierten registros de Prisma a entidades de dominio.
// Esto aísla el dominio de la estructura física de la BD.
// -------------------------------------------------------------------

function mapUsuario(prismaUser: {
  id: string
  nombre: string
  pinHash: string
  rol: string
  activo: boolean
  createdAt: Date
  updatedAt: Date
}): Usuario & { pinHash: string } {
  return {
    id: prismaUser.id,
    nombre: prismaUser.nombre,
    rol: prismaUser.rol as RolUsuario,
    activo: prismaUser.activo,
    createdAt: prismaUser.createdAt,
    updatedAt: prismaUser.updatedAt,
    pinHash: prismaUser.pinHash,
  }
}

function mapEjercicio(prismaEj: {
  id: string
  anio: number
  nombre: string
  activo: boolean
  cerrado: boolean
  createdAt: Date
  updatedAt: Date
}): EjercicioContable {
  return {
    id: prismaEj.id,
    anio: prismaEj.anio,
    nombre: prismaEj.nombre,
    activo: prismaEj.activo,
    cerrado: prismaEj.cerrado,
    createdAt: prismaEj.createdAt,
    updatedAt: prismaEj.updatedAt,
  }
}

// -------------------------------------------------------------------
// Implementación del repositorio de usuarios.
// -------------------------------------------------------------------
export class PrismaUsuarioRepository implements IUsuarioRepository {
  async listarActivos(): Promise<UsuarioPublico[]> {
    const usuarios = await db.usuario.findMany({
      where: { activo: true },
      orderBy: { nombre: 'asc' },
      select: { id: true, nombre: true, rol: true },
    })
    return usuarios.map((u) => ({
      id: u.id,
      nombre: u.nombre,
      rol: u.rol as RolUsuario,
    }))
  }

  async obtenerPorId(id: string): Promise<(Usuario & { pinHash: string }) | null> {
    const usuario = await db.usuario.findUnique({ where: { id } })
    if (!usuario) return null
    return mapUsuario(usuario)
  }

  async obtenerPorNombre(nombre: string): Promise<(Usuario & { pinHash: string }) | null> {
    const usuario = await db.usuario.findUnique({ where: { nombre } })
    if (!usuario) return null
    return mapUsuario(usuario)
  }

  async crear(input: {
    nombre: string
    pinHash: string
    rol: RolUsuario
  }): Promise<Usuario> {
    const nuevo = await db.usuario.create({
      data: {
        nombre: input.nombre,
        pinHash: input.pinHash,
        rol: input.rol,
      },
    })
    const { pinHash, ...usuarioSinPin } = mapUsuario(nuevo)
    void pinHash // se descarta el pinHash en la respuesta
    return usuarioSinPin
  }

  async actualizar(
    id: string,
    input: Partial<{
      nombre: string
      pinHash: string
      rol: RolUsuario
      activo: boolean
    }>,
  ): Promise<Usuario> {
    const actualizado = await db.usuario.update({
      where: { id },
      data: input,
    })
    const { pinHash, ...usuarioSinPin } = mapUsuario(actualizado)
    void pinHash
    return usuarioSinPin
  }

  async eliminar(id: string): Promise<void> {
    await db.usuario.delete({ where: { id } })
  }

  async contarPorRol(): Promise<{ rol: RolUsuario; total: number }[]> {
    const resultado = await db.usuario.groupBy({
      by: ['rol'],
      _count: true,
    })
    return resultado.map((r) => ({
      rol: r.rol as RolUsuario,
      total: r._count,
    }))
  }
}

// -------------------------------------------------------------------
// Implementación del repositorio de ejercicios contables.
// -------------------------------------------------------------------
export class PrismaEjercicioRepository implements IEjercicioRepository {
  async listar(): Promise<EjercicioContable[]> {
    const ejercicios = await db.ejercicioContable.findMany({
      orderBy: { anio: 'desc' },
    })
    return ejercicios.map(mapEjercicio)
  }

  async obtenerActivo(): Promise<EjercicioContable | null> {
    const ejercicio = await db.ejercicioContable.findFirst({
      where: { activo: true },
    })
    return ejercicio ? mapEjercicio(ejercicio) : null
  }

  async obtenerPorId(id: string): Promise<EjercicioContable | null> {
    const ejercicio = await db.ejercicioContable.findUnique({ where: { id } })
    return ejercicio ? mapEjercicio(ejercicio) : null
  }

  async obtenerPorAnio(anio: number): Promise<EjercicioContable | null> {
    const ejercicio = await db.ejercicioContable.findUnique({ where: { anio } })
    return ejercicio ? mapEjercicio(ejercicio) : null
  }

  async crear(input: { anio: number; nombre: string }): Promise<EjercicioContable> {
    // Al crear un nuevo ejercicio, lo dejamos inactivo por defecto.
    // El dueño deberá activarlo explícitamente.
    const nuevo = await db.ejercicioContable.create({
      data: {
        anio: input.anio,
        nombre: input.nombre,
        activo: false,
      },
    })
    return mapEjercicio(nuevo)
  }

  async activar(id: string): Promise<EjercicioContable> {
    // Transacción: desactivar todos los ejercicios y activar el indicado.
    const activado = await db.$transaction(async (tx) => {
      await tx.ejercicioContable.updateMany({
        where: { activo: true },
        data: { activo: false },
      })
      return tx.ejercicioContable.update({
        where: { id },
        data: { activo: true },
      })
    })
    return mapEjercicio(activado)
  }

  async cerrar(id: string): Promise<EjercicioContable> {
    const cerrado = await db.ejercicioContable.update({
      where: { id },
      data: { cerrado: true, activo: false },
    })
    return mapEjercicio(cerrado)
  }
}

// -------------------------------------------------------------------
// Instancias singleton de los repositorios.
// Se usan en toda la aplicación a través de estas exportaciones.
// -------------------------------------------------------------------
export const usuarioRepository = new PrismaUsuarioRepository()
export const ejercicioRepository = new PrismaEjercicioRepository()
