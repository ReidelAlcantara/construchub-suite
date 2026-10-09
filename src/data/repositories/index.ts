// ===================================================================
// CAPA DE DATOS - Implementación de Repositorios con Prisma
// ===================================================================
// Esta capa IMPLEMENTA las interfaces definidas en el dominio.
// Es la única parte del código que conoce Prisma y la estructura
// física de la base de datos. Cualquier cambio de ORM solo afecta
// a este archivo.
// ===================================================================

import { db } from '@/lib/db'
import type { Decimal } from '@prisma/client/runtime/library'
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
  Obra,
  ObraConStats,
  ObjetoObra,
  ObjetoObraConStats,
  ValoresFinancierosObjeto,
  ConfiguracionItem,
  TipoConfiguracion,
} from '@/domain/types'
import {
  calcularValoresFinancieros,
} from '@/domain/finanzas'
import { consolidarCronograma } from '@/domain/cronograma'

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

// ===================================================================
// IMPLEMENTACIÓN: Repositorio de Obra
// ===================================================================
// Las obras son globales (no se aíslan por ejercicio contable).
// ===================================================================

function mapObra(p: {
  id: string
  nombre: string
  instalacionHotelera: string
  cadenaHotelera: string
  habitacionesTotales: number
  usuarioId: string
  createdAt: Date
  updatedAt: Date
  // v1.39.0: sello de última edición (puede faltar en mocks antiguos).
  ultimaEdicionUsuarioId?: string | null
  ultimaEdicionEn?: Date | null
}): Obra {
  return {
    id: p.id,
    nombre: p.nombre,
    instalacionHotelera: p.instalacionHotelera,
    cadenaHotelera: p.cadenaHotelera,
    habitacionesTotales: p.habitacionesTotales,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    ultimaEdicionUsuarioId: p.ultimaEdicionUsuarioId ?? null,
    ultimaEdicionEn: p.ultimaEdicionEn ?? null,
  }
}

/**
 * Select de los campos de cronograma de los objetos de una obra,
 * para consolidar el cronograma de la obra (v1.19.0).
 */
const selectCronogramaObjetos = {
  id: true,
  fechaInicio: true,
  fechaFin: true,
  terminada: true,
  fechaFinReal: true,
} as const

export class PrismaObraRepository implements IObraRepository {
  async listar(ejercicioId: string): Promise<ObraConStats[]> {
    // Filtrar obras por ejercicio contable, excluyendo las soft-deleted
    const obras = await db.obra.findMany({
      where: { ejercicioId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        usuario: { select: { nombre: true } },
        // v1.39.0: nombre del último editor para la columna "Última edición".
        ultimaEdicionUsuario: { select: { nombre: true } },
        objetosObra: {
          where: { ejercicioId, deletedAt: null },
          select: selectCronogramaObjetos,
        },
      },
    })
    return obras.map((p) => ({
      ...mapObra(p),
      nombreResponsable: p.usuario.nombre,
      nombreUltimaEdicion: p.ultimaEdicionUsuario?.nombre ?? null,
      totalObjetosEnEjercicio: p.objetosObra.length,
      // Cronograma consolidado de la obra desde sus objetos (v1.19.0).
      cronograma: consolidarCronograma(p.objetosObra),
    }))
  }

  async listarPorUsuario(usuarioId: string, ejercicioId: string): Promise<ObraConStats[]> {
    const obras = await db.obra.findMany({
      where: { usuarioId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        usuario: { select: { nombre: true } },
        ultimaEdicionUsuario: { select: { nombre: true } },
        objetosObra: {
          where: { ejercicioId, deletedAt: null },
          select: selectCronogramaObjetos,
        },
      },
    })
    return obras.map((p) => ({
      ...mapObra(p),
      nombreResponsable: p.usuario.nombre,
      nombreUltimaEdicion: p.ultimaEdicionUsuario?.nombre ?? null,
      totalObjetosEnEjercicio: p.objetosObra.length,
      // Cronograma consolidado de la obra desde sus objetos (v1.19.0).
      cronograma: consolidarCronograma(p.objetosObra),
    }))
  }

  async listarPaginado(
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
  }> {
    const page = Math.max(1, options?.page ?? 1)
    const pageSize = Math.min(100, Math.max(1, options?.pageSize ?? 20))
    const skip = (page - 1) * pageSize

    const where = {
      ejercicioId,
      deletedAt: null,
      ...(options?.busqueda
        ? {
            nombre: {
              contains: options.busqueda,
              mode: 'insensitive' as const,
            },
          }
        : {}),
    }

    const [obras, total] = await Promise.all([
      db.obra.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        include: {
          usuario: { select: { nombre: true } },
          ultimaEdicionUsuario: { select: { nombre: true } },
          objetosObra: {
            where: { ejercicioId, deletedAt: null },
            select: selectCronogramaObjetos,
          },
        },
      }),
      db.obra.count({ where }),
    ])

    return {
      items: obras.map((p) => ({
        ...mapObra(p),
        nombreResponsable: p.usuario.nombre,
        nombreUltimaEdicion: p.ultimaEdicionUsuario?.nombre ?? null,
        totalObjetosEnEjercicio: p.objetosObra.length,
        // Cronograma consolidado de la obra desde sus objetos (v1.19.0).
        cronograma: consolidarCronograma(p.objetosObra),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    }
  }

  async obtenerPorId(id: string): Promise<Obra | null> {
    // Excluye las soft-deleted en obtenerPorId también
    const obra = await db.obra.findFirst({
      where: { id, deletedAt: null },
    })
    return obra ? mapObra(obra) : null
  }

  async crear(input: {
    nombre: string
    instalacionHotelera: string
    cadenaHotelera: string
    habitacionesTotales: number
    usuarioId: string
    ejercicioId: string
  }): Promise<Obra> {
    // v1.39.0: quien crea la obra es su primera "última edición".
    const nueva = await db.obra.create({
      data: {
        ...input,
        ultimaEdicionUsuarioId: input.usuarioId,
        ultimaEdicionEn: new Date(),
      },
    })
    return mapObra(nueva)
  }

  async actualizar(
    id: string,
    input: Partial<{
      nombre: string
      instalacionHotelera: string
      cadenaHotelera: string
      habitacionesTotales: number
    }>,
  ): Promise<Obra> {
    const actualizada = await db.obra.update({
      where: { id },
      data: input,
    })
    return mapObra(actualizada)
  }

  /**
   * v1.39.0: estampa la "última edición" de la obra. Silencioso si la
   * obra no existe (p. ej. apertura concurrente con su eliminación):
   * el sello es informativo, jamás debe romper la operación principal.
   */
  async registrarUltimaEdicion(obraId: string, usuarioId: string): Promise<void> {
    await db.obra
      .update({
        where: { id: obraId },
        data: {
          ultimaEdicionUsuarioId: usuarioId,
          ultimaEdicionEn: new Date(),
        },
      })
      .catch(() => {
        // Obra inexistente o eliminada: no hay nada que estampar.
      })
  }

  /**
   * Soft-delete: marca la obra como eliminada estableciendo deletedAt.
   * La obra sigue en la BD para auditoría y posible restauración,
   * pero ya no aparece en listados normales.
   * Para borrar definitivo, usar eliminarDefinitivo().
   */
  async eliminar(id: string): Promise<void> {
    await db.obra.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  /**
   * Restaura una obra soft-deleted (quita deletedAt).
   */
  async restaurar(id: string): Promise<void> {
    await db.obra.update({
      where: { id },
      data: { deletedAt: null },
    })
  }

  /**
   * Eliminación definitiva (irreversible). Solo usar si se quiere
   * borrar físicamente la obra de la BD.
   */
  async eliminarDefinitivo(id: string): Promise<void> {
    await db.obra.delete({ where: { id } })
  }
}

// ===================================================================
// IMPLEMENTACIÓN: Repositorio de ObjetoObra
// ===================================================================
// Los objetos SÍ se aíslan por ejercicio contable.
// ===================================================================

function mapObjetoObra(p: {
  id: string
  nombre: string
  constructorContratado: string
  numeroContrato: string
  constructorNit: string | null
  entidadInversionistaNombre: string | null
  entidadInversionistaNit: string | null
  valorContratoInicial: Decimal | null
  suplemento1: Decimal | null
  suplemento2: Decimal | null
  suplemento3: Decimal | null
  suplemento4: Decimal | null
  obraId: string
  ejercicioId: string
  usuarioId: string
  createdAt: Date
  updatedAt: Date
  fechaInicio: Date | null
  fechaFin: Date | null
  terminada: boolean
  fechaFinReal: Date | null
  // v1.39.0: sello de última edición (puede faltar en mocks antiguos).
  ultimaEdicionUsuarioId?: string | null
  ultimaEdicionEn?: Date | null
}): ObjetoObra {
  return {
    id: p.id,
    nombre: p.nombre,
    constructorContratado: p.constructorContratado,
    numeroContrato: p.numeroContrato,
    constructorNit: p.constructorNit,
    entidadInversionistaNombre: p.entidadInversionistaNombre,
    entidadInversionistaNit: p.entidadInversionistaNit,
    valorContratoInicial: p.valorContratoInicial ? Number(p.valorContratoInicial) : null,
    suplemento1: p.suplemento1 ? Number(p.suplemento1) : null,
    suplemento2: p.suplemento2 ? Number(p.suplemento2) : null,
    suplemento3: p.suplemento3 ? Number(p.suplemento3) : null,
    suplemento4: p.suplemento4 ? Number(p.suplemento4) : null,
    obraId: p.obraId,
    ejercicioId: p.ejercicioId,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    fechaInicio: p.fechaInicio,
    fechaFin: p.fechaFin,
    terminada: p.terminada,
    fechaFinReal: p.fechaFinReal,
    ultimaEdicionUsuarioId: p.ultimaEdicionUsuarioId ?? null,
    ultimaEdicionEn: p.ultimaEdicionEn ?? null,
  }
}

export class PrismaObjetoObraRepository implements IObjetoObraRepository {
  async listarPorObraYEjercicio(
    obraId: string,
    ejercicioId: string,
  ): Promise<ObjetoObraConStats[]> {
    // Aislamiento clave: filtramos por obraId AND ejercicioId,
    // excluyendo los objetos soft-deleted.
    // Esto garantiza que cada año solo vea sus propios objetos.
    const objetos = await db.objetoObra.findMany({
      where: { obraId, ejercicioId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        obra: { select: { nombre: true } },
        usuario: { select: { nombre: true } },
        // v1.39.0: último editor del objeto (tarjetas "Última edición").
        ultimaEdicionUsuario: { select: { nombre: true } },
        ejercicio: { select: { anio: true } },
        // Incluir certificaciones asociadas para calcular totalCertificado.
        // Solo sumamos las que no están anuladas.
        certificacionesObra: {
          where: { estado: { not: 'ANULADO' } },
          select: {
            valorCertificado: true,
            descuentoMateriales: true,
          },
        },
      },
    })
    return objetos.map((p) => {
      const base = mapObjetoObra(p)
      // totalFactura = valorCertificado - descuentoMateriales (por cada certificación)
      const totalCertificado = p.certificacionesObra.reduce((sum, c) => {
        return sum + (Number(c.valorCertificado) - Number(c.descuentoMateriales))
      }, 0)
      // Fórmula financiera núcleo única: src/domain/finanzas.ts (CAL-03)
      const derivados = calcularValoresFinancieros(base, totalCertificado)
      return {
        ...base,
        nombreObra: p.obra.nombre,
        nombreResponsable: p.usuario.nombre,
        nombreUltimaEdicion: p.ultimaEdicionUsuario?.nombre ?? null,
        ejercicioAnio: p.ejercicio.anio,
        valorTotalContratado: derivados.valorTotalContratado,
        totalCertificado: derivados.totalCertificado,
        pendientePorFacturar: derivados.pendientePorFacturar,
      }
    })
  }

  async listarPaginadoPorObraYEjercicio(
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
  }> {
    const page = Math.max(1, options?.page ?? 1)
    const pageSize = Math.min(100, Math.max(1, options?.pageSize ?? 20))
    const skip = (page - 1) * pageSize

    const where = {
      obraId,
      ejercicioId,
      deletedAt: null,
      ...(options?.busqueda
        ? {
            nombre: {
              contains: options.busqueda,
              mode: 'insensitive' as const,
            },
          }
        : {}),
    }

    const [objetos, total] = await Promise.all([
      db.objetoObra.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        include: {
          obra: { select: { nombre: true } },
          usuario: { select: { nombre: true } },
          ultimaEdicionUsuario: { select: { nombre: true } },
          ejercicio: { select: { anio: true } },
          certificacionesObra: {
            where: { estado: { not: 'ANULADO' } },
            select: {
              valorCertificado: true,
              descuentoMateriales: true,
            },
          },
        },
      }),
      db.objetoObra.count({ where }),
    ])

    const items = objetos.map((p) => {
      const base = mapObjetoObra(p)
      const totalCertificado = p.certificacionesObra.reduce((sum, c) => {
        return sum + (Number(c.valorCertificado) - Number(c.descuentoMateriales))
      }, 0)
      // Fórmula financiera núcleo única: src/domain/finanzas.ts (CAL-03)
      const derivados = calcularValoresFinancieros(base, totalCertificado)
      return {
        ...base,
        nombreObra: p.obra.nombre,
        nombreResponsable: p.usuario.nombre,
        nombreUltimaEdicion: p.ultimaEdicionUsuario?.nombre ?? null,
        ejercicioAnio: p.ejercicio.anio,
        valorTotalContratado: derivados.valorTotalContratado,
        totalCertificado: derivados.totalCertificado,
        pendientePorFacturar: derivados.pendientePorFacturar,
      }
    })

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    }
  }

  async obtenerPorId(id: string): Promise<ObjetoObra | null> {
    // Excluye los soft-deleted
    const objeto = await db.objetoObra.findFirst({
      where: { id, deletedAt: null },
    })
    return objeto ? mapObjetoObra(objeto) : null
  }

  async crear(input: {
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
  }): Promise<ObjetoObra> {
    // Separamos los valores financieros del resto para mapearlos
    // correctamente a las columnas de la BD.
    const { valoresFinancieros, ...datosBasicos } = input
    const ahora = new Date()
    const nuevo = await db.objetoObra.create({
      data: {
        ...datosBasicos,
        ...valoresFinancieros,
        // v1.39.0: quien registra el objeto es su primera "última edición".
        ultimaEdicionUsuarioId: input.usuarioId,
        ultimaEdicionEn: ahora,
      },
    })
    // La obra madre también queda "editada" por el añadido (v1.39.0):
    // alimenta la columna "Última edición" de la lista de obras.
    await db.obra
      .update({
        where: { id: input.obraId },
        data: {
          ultimaEdicionUsuarioId: input.usuarioId,
          ultimaEdicionEn: ahora,
        },
      })
      .catch(() => {})
    return mapObjetoObra(nuevo)
  }

  async actualizar(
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
  ): Promise<ObjetoObra> {
    // Aplanamos valoresFinancieros en el top-level del data. Los
    // campos del cronograma ya vienen top-level (columnas de la tabla).
    const { valoresFinancieros, ...datosBasicos } = input
    const actualizado = await db.objetoObra.update({
      where: { id },
      data: {
        ...datosBasicos,
        ...valoresFinancieros,
      },
    })
    return mapObjetoObra(actualizado)
  }

  /**
   * Soft-delete: marca el objeto como eliminado con deletedAt.
   * Sigue en la BD para auditoría y posible restauración.
   */
  async eliminar(id: string): Promise<void> {
    await db.objetoObra.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }

  /**
   * Restaura un objeto soft-deleted.
   */
  async restaurar(id: string): Promise<void> {
    await db.objetoObra.update({
      where: { id },
      data: { deletedAt: null },
    })
  }

  /**
   * v1.39.0: estampa la "última edición" del objeto Y de su obra madre
   * (al abrir el detalle o modificar cualquiera de sus datos).
   * Silencioso si el objeto no existe: el sello es informativo.
   */
  async registrarUltimaEdicion(objetoId: string, usuarioId: string): Promise<void> {
    const ahora = new Date()
    const objeto = await db.objetoObra
      .update({
        where: { id: objetoId },
        data: {
          ultimaEdicionUsuarioId: usuarioId,
          ultimaEdicionEn: ahora,
        },
        select: { obraId: true },
      })
      .catch(() => null)
    if (!objeto) return
    await db.obra
      .update({
        where: { id: objeto.obraId },
        data: {
          ultimaEdicionUsuarioId: usuarioId,
          ultimaEdicionEn: ahora,
        },
      })
      .catch(() => {})
  }

  /**
   * Eliminación definitiva (irreversible).
   */
  async eliminarDefinitivo(id: string): Promise<void> {
    await db.objetoObra.delete({ where: { id } })
  }
}

// -------------------------------------------------------------------
// Instancias singleton de los nuevos repositorios.
// -------------------------------------------------------------------
export const obraRepository = new PrismaObraRepository()
export const objetoObraRepository = new PrismaObjetoObraRepository()

// ===================================================================
// IMPLEMENTACIÓN: Repositorio de Configuración (listas desplegables)
// ===================================================================

function mapConfiguracionItem(p: {
  id: string
  tipo: string
  nombre: string
  nit: string | null
  factor: Decimal | null
  descripcion: string | null
  activo: boolean
  ejercicioId: string | null
  usuarioId: string
  createdAt: Date
  updatedAt: Date
}): ConfiguracionItem {
  return {
    id: p.id,
    tipo: p.tipo as TipoConfiguracion,
    nombre: p.nombre,
    nit: p.nit,
    factor: p.factor ? Number(p.factor) : null,
    descripcion: p.descripcion,
    activo: p.activo,
    ejercicioId: p.ejercicioId,
    usuarioId: p.usuarioId,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

export class PrismaConfiguracionRepository implements IConfiguracionRepository {
  /**
   * Lista items de un tipo específico. Los items son GLOBALES (no se
   * filtran por ejercicio) para que estén disponibles en todos los años.
   * El parámetro `ejercicioId` se mantiene por compatibilidad de firma
   * pero NO se usa para filtrar.
   */
  async listarPorTipo(
    tipo: TipoConfiguracion,
    _ejercicioId: string,
  ): Promise<ConfiguracionItem[]> {
    const items = await db.configuracionItem.findMany({
      where: { tipo, activo: true },
      orderBy: { nombre: 'asc' },
    })
    return items.map(mapConfiguracionItem)
  }

  /**
   * Lista todos los items de configuración. Globales (sin filtro de
   * ejercicio).
   */
  async listarTodos(_ejercicioId: string): Promise<ConfiguracionItem[]> {
    const items = await db.configuracionItem.findMany({
      orderBy: [{ tipo: 'asc' }, { nombre: 'asc' }],
    })
    return items.map(mapConfiguracionItem)
  }

  /**
   * Crea un nuevo item de configuración GLOBAL (ejercicioId = null).
   * El parámetro `ejercicioId` se ignora por compatibilidad de firma
   * pero los items se crean como globales para compartirse entre años.
   */
  async crear(input: {
    tipo: TipoConfiguracion
    nombre: string
    nit?: string | null
    factor?: number | null
    descripcion: string | null
    ejercicioId?: string | null // se ignora, items son globales
    usuarioId: string
  }): Promise<ConfiguracionItem> {
    const nuevo = await db.configuracionItem.create({
      data: {
        tipo: input.tipo,
        nombre: input.nombre,
        nit: input.nit ?? null,
        factor: input.factor ?? null,
        descripcion: input.descripcion,
        // ejercicioId: null → item global compartido entre todos los ejercicios
        ejercicioId: null,
        usuarioId: input.usuarioId,
      },
    })
    return mapConfiguracionItem(nuevo)
  }

  async actualizar(
    id: string,
    input: Partial<{ nombre: string; nit: string | null; factor: number | null; descripcion: string; activo: boolean }>,
  ): Promise<ConfiguracionItem> {
    const actualizado = await db.configuracionItem.update({
      where: { id },
      data: input,
    })
    return mapConfiguracionItem(actualizado)
  }

  async eliminar(id: string): Promise<void> {
    await db.configuracionItem.delete({ where: { id } })
  }
}

export const configuracionRepository = new PrismaConfiguracionRepository()
