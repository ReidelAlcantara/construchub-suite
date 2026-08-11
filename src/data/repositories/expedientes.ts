// ===================================================================
// CAPA DE DATOS - Repositorio de Expedientes de Obra
// ===================================================================

import { db } from '@/lib/db'
import type {
  EstadoExpediente,
  TipoDocumentoExpediente,
} from '@/domain/types'

// -------------------------------------------------------------------
// Tipos del dominio para expedientes
// -------------------------------------------------------------------
export interface ExpedienteConDatos {
  id: string
  objetoObraId: string
  estado: EstadoExpediente
  observaciones: string | null
  fechaApertura: Date
  fechaCierre: Date | null
  createdAt: Date
  updatedAt: Date
  // Datos del objeto de obra
  objetoObra: {
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
    valorContratoInicial: number | null
    suplemento1: number | null
    suplemento2: number | null
    suplemento3: number | null
    suplemento4: number | null
    obra: { id: string; nombre: string; instalacionHotelera: string; cadenaHotelera: string }
  }
  documentos: DocumentoExpedienteItem[]
  totalDocumentos: number
}

export interface DocumentoExpedienteItem {
  id: string
  expedienteId: string
  tipo: TipoDocumentoExpediente
  titulo: string
  descripcion: string | null
  fecha: Date
  url: string | null
  nombreArchivo: string | null
  createdAt: Date
}

// -------------------------------------------------------------------
// Includes
// -------------------------------------------------------------------
const expedienteInclude = {
  objetoObra: {
    select: {
      id: true,
      nombre: true,
      constructorContratado: true,
      numeroContrato: true,
      valorContratoInicial: true,
      suplemento1: true,
      suplemento2: true,
      suplemento3: true,
      suplemento4: true,
      obra: {
        select: { id: true, nombre: true, instalacionHotelera: true, cadenaHotelera: true },
      },
    },
  },
  documentos: {
    orderBy: { fecha: 'desc' as const },
  },
  _count: { select: { documentos: true } },
}

function mapExpediente(p: any): ExpedienteConDatos {
  return {
    id: p.id,
    objetoObraId: p.objetoObraId,
    estado: p.estado as EstadoExpediente,
    observaciones: p.observaciones,
    fechaApertura: p.fechaApertura,
    fechaCierre: p.fechaCierre,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    objetoObra: {
      id: p.objetoObra.id,
      nombre: p.objetoObra.nombre,
      constructorContratado: p.objetoObra.constructorContratado,
      numeroContrato: p.objetoObra.numeroContrato,
      valorContratoInicial: p.objetoObra.valorContratoInicial ? Number(p.objetoObra.valorContratoInicial) : null,
      suplemento1: p.objetoObra.suplemento1 ? Number(p.objetoObra.suplemento1) : null,
      suplemento2: p.objetoObra.suplemento2 ? Number(p.objetoObra.suplemento2) : null,
      suplemento3: p.objetoObra.suplemento3 ? Number(p.objetoObra.suplemento3) : null,
      suplemento4: p.objetoObra.suplemento4 ? Number(p.objetoObra.suplemento4) : null,
      obra: p.objetoObra.obra,
    },
    documentos: p.documentos.map((d: any) => ({
      id: d.id,
      expedienteId: d.expedienteId,
      tipo: d.tipo as TipoDocumentoExpediente,
      titulo: d.titulo,
      descripcion: d.descripcion,
      fecha: d.fecha,
      url: d.url,
      nombreArchivo: d.nombreArchivo,
      createdAt: d.createdAt,
    })),
    totalDocumentos: p._count.documentos,
  }
}

// ===================================================================
// REPOSITORIO
// ===================================================================

export const expedienteRepository = {
  /** Lista todos los expedientes del ejercicio activo */
  async listar(ejercicioId: string): Promise<ExpedienteConDatos[]> {
    const items = await db.expedienteObra.findMany({
      where: { objetoObra: { ejercicioId } },
      orderBy: { createdAt: 'desc' },
      include: expedienteInclude,
    })
    return items.map(mapExpediente)
  },

  /** Obtiene el expediente por el ID del objeto de obra */
  async obtenerPorObjetoObra(objetoObraId: string): Promise<ExpedienteConDatos | null> {
    const item = await db.expedienteObra.findUnique({
      where: { objetoObraId },
      include: expedienteInclude,
    })
    return item ? mapExpediente(item) : null
  },

  /** Obtiene un expediente por ID */
  async obtenerPorId(id: string): Promise<ExpedienteConDatos | null> {
    const item = await db.expedienteObra.findUnique({
      where: { id },
      include: expedienteInclude,
    })
    return item ? mapExpediente(item) : null
  },

  /** Crea un expediente para un objeto de obra */
  async crear(objetoObraId: string): Promise<ExpedienteConDatos | null> {
    // Verificar que no exista ya
    const existente = await db.expedienteObra.findUnique({
      where: { objetoObraId },
    })
    if (existente) return this.obtenerPorObjetoObra(objetoObraId)

    const nuevo = await db.expedienteObra.create({
      data: { objetoObraId },
      include: expedienteInclude,
    })
    return mapExpediente(nuevo)
  },

  /** Actualiza el estado del expediente */
  async actualizarEstado(
    id: string,
    estado: EstadoExpediente,
    observaciones?: string,
  ): Promise<void> {
    const data: { estado: EstadoExpediente; observaciones?: string; fechaCierre?: Date } = { estado }
    if (observaciones !== undefined) data.observaciones = observaciones
    if (estado === 'CERRADO') data.fechaCierre = new Date()
    await db.expedienteObra.update({ where: { id }, data })
  },

  /** Elimina un expediente (solo si no tiene documentos) */
  async eliminar(id: string): Promise<void> {
    await db.expedienteObra.delete({ where: { id } })
  },

  // === Documentos ===

  /** Agrega un documento al expediente */
  async agregarDocumento(input: {
    expedienteId: string
    tipo: TipoDocumentoExpediente
    titulo: string
    descripcion?: string | null
    fecha?: Date
    url?: string | null
    nombreArchivo?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<DocumentoExpedienteItem> {
    const nuevo = await db.documentoExpediente.create({
      data: {
        expedienteId: input.expedienteId,
        tipo: input.tipo,
        titulo: input.titulo,
        descripcion: input.descripcion ?? null,
        fecha: input.fecha ?? new Date(),
        url: input.url ?? null,
        nombreArchivo: input.nombreArchivo ?? null,
        ejercicioId: input.ejercicioId,
        usuarioId: input.usuarioId,
      },
    })
    return {
      id: nuevo.id,
      expedienteId: nuevo.expedienteId,
      tipo: nuevo.tipo as TipoDocumentoExpediente,
      titulo: nuevo.titulo,
      descripcion: nuevo.descripcion,
      fecha: nuevo.fecha,
      url: nuevo.url,
      nombreArchivo: nuevo.nombreArchivo,
      createdAt: nuevo.createdAt,
    }
  },

  /** Elimina un documento */
  async eliminarDocumento(docId: string): Promise<void> {
    await db.documentoExpediente.delete({ where: { id: docId } })
  },
}
