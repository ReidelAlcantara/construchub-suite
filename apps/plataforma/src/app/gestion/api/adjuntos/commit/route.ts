// ===================================================================
// API ROUTE: /api/adjuntos/commit
// ===================================================================
// Recibe una lista de adjuntos ya subidos a Cloudinary (con su URL y
// publicId) y los asocia a un refId real (por ejemplo, el ID de una
// factura recién creada), guardando sus metadatos en la BD.
//
// Body JSON:
//   {
//     refTipo: "FACTURA_COMERCIAL" | "FACTURA_SERVICIO" | ...,
//     refId: "abc123",
//     adjuntos: [
//       { url, publicId, nombre, tamaño, mimeType, tipo }
//     ]
//   }
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { adjuntoDocumentoRepository, type AdjuntoDocumentoItem } from '@gestion/data/repositories/adjuntos'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import type { RefAdjunto, TipoAdjunto } from '@suite/modulo-construchub/domain/types'

const REF_VALIDOS: RefAdjunto[] = [
  'VALE_SALIDA',
  'OFERTA_COMERCIAL',
  'FACTURA_COMERCIAL',
  'PRESUPUESTO_OBRA',
  'CERTIFICACION_OBRA',
  'FACTURA_SERVICIO',
]

interface AdjuntoPendienteInput {
  url: string
  publicId?: string | null
  nombre: string
  tamaño: number
  mimeType: string
  tipo: 'PDF' | 'IMAGEN'
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
    }

    const body = await request.json()
    const { refTipo, refId, adjuntos } = body as {
      refTipo?: RefAdjunto
      refId?: string
      adjuntos?: AdjuntoPendienteInput[]
    }

    if (!refTipo || !REF_VALIDOS.includes(refTipo)) {
      return NextResponse.json({ error: 'refTipo inválido' }, { status: 400 })
    }
    if (!refId) {
      return NextResponse.json({ error: 'refId requerido' }, { status: 400 })
    }
    if (!Array.isArray(adjuntos) || adjuntos.length === 0) {
      return NextResponse.json({ error: 'No hay adjuntos a commitear' }, { status: 400 })
    }

    const creados: AdjuntoDocumentoItem[] = []
    for (const adj of adjuntos) {
      const tipoValido: TipoAdjunto = adj.tipo === 'PDF' ? 'PDF' : 'IMAGEN'
      const nuevo = await adjuntoDocumentoRepository.crear({
        tipo: tipoValido,
        refTipo,
        refId,
        url: adj.url,
        nombre: adj.nombre,
        tamaño: adj.tamaño,
        mimeType: adj.mimeType,
        publicId: adj.publicId ?? null,
        usuarioId: sesion.usuarioId,
      })
      creados.push(nuevo)
    }

    return NextResponse.json({ adjuntos: creados, count: creados.length }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al commitear adjuntos'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
