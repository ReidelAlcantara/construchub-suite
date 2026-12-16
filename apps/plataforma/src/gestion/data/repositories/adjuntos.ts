// ===================================================================
// CAPA DE DATOS - Repositorio de Adjuntos de Documentos
// ===================================================================
// Gestiona la metadata de archivos adjuntos (PDFs, imágenes) asociados
// a cualquier documento del sistema (Facturas, Vales, etc.).
//
// El archivo físico se guarda en Cloudinary; aquí solo se guarda la
// referencia (URL + metadata).
// ===================================================================

import { db } from '@gestion/lib/db'
import type { RefAdjunto, TipoAdjunto } from '@suite/modulo-construchub/domain/types'

export interface AdjuntoDocumentoItem {
  id: string
  tipo: TipoAdjunto
  refTipo: RefAdjunto
  refId: string
  url: string
  nombre: string
  tamaño: number
  mimeType: string
  publicId: string | null
  usuarioId: string
  usuario: { id: string; nombre: string }
  createdAt: Date
}

const include = {
  usuario: { select: { id: true, nombre: true } },
}

function mapItem(p: {
  id: string
  tipo: string
  refTipo: string
  refId: string
  url: string
  nombre: string
  tamaño: number
  mimeType: string
  publicId: string | null
  usuarioId: string
  createdAt: Date
  usuario: { id: string; nombre: string }
}): AdjuntoDocumentoItem {
  return {
    id: p.id,
    tipo: p.tipo as TipoAdjunto,
    refTipo: p.refTipo as RefAdjunto,
    refId: p.refId,
    url: p.url,
    nombre: p.nombre,
    tamaño: p.tamaño,
    mimeType: p.mimeType,
    publicId: p.publicId,
    usuarioId: p.usuarioId,
    usuario: p.usuario,
    createdAt: p.createdAt,
  }
}

export const adjuntoDocumentoRepository = {
  async listarPorReferencia(
    refTipo: RefAdjunto,
    refId: string,
  ): Promise<AdjuntoDocumentoItem[]> {
    const items = await db.adjuntoDocumento.findMany({
      where: { refTipo, refId },
      orderBy: { createdAt: 'desc' },
      include,
    })
    return items.map(mapItem)
  },

  async crear(input: {
    tipo: TipoAdjunto
    refTipo: RefAdjunto
    refId: string
    url: string
    nombre: string
    tamaño: number
    mimeType: string
    publicId?: string | null
    usuarioId: string
  }): Promise<AdjuntoDocumentoItem> {
    const nuevo = await db.adjuntoDocumento.create({
      data: {
        tipo: input.tipo,
        refTipo: input.refTipo,
        refId: input.refId,
        url: input.url,
        nombre: input.nombre,
        tamaño: input.tamaño,
        mimeType: input.mimeType,
        publicId: input.publicId ?? null,
        usuarioId: input.usuarioId,
      },
      include,
    })
    return mapItem(nuevo)
  },

  async obtenerPorId(id: string): Promise<AdjuntoDocumentoItem | null> {
    const item = await db.adjuntoDocumento.findUnique({
      where: { id },
      include,
    })
    if (!item) return null
    return mapItem(item)
  },

  async eliminar(id: string): Promise<void> {
    await db.adjuntoDocumento.delete({ where: { id } })
  },
}
