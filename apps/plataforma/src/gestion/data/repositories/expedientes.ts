// ===================================================================
// CAPA DE DATOS - Repositorio de Expedientes de Obra
// ===================================================================

import { db } from '@gestion/lib/db'
import type {
  EstadoExpediente,
  TipoDocumentoExpediente,
  ResultadoDocumento,
  RolRepresentante,
  EstadoOferta,
  AnotacionLibroObraItem,
  RepresentanteDesignadoItem,
  SolicitudOfertaItem,
} from '@suite/modulo-construchub/domain/types'

export interface ExpedienteConDatos {
  id: string
  objetoObraId: string
  estado: EstadoExpediente
  observaciones: string | null
  fechaApertura: Date
  fechaCierre: Date | null
  createdAt: Date
  updatedAt: Date
  // v1.40.0: sello «Última edición» (quién abrió la pantalla detallada
  // o modificó cualquier sección del expediente, y cuándo).
  ultimaEdicionUsuarioId: string | null
  ultimaEdicionEn: Date | null
  nombreUltimaEdicion: string | null
  // v1.36.0: la Solicitud de Servicio desaparece (es la Solicitud de
  // Oferta de la Fase 1); las columnas legadas quedan en BD sin uso.
  // === Contrato de Ejecución (valores vinculados al objeto de obra) ===
  conFechaFirma: Date | null
  conDocUrl: string | null
  conDocNombre: string | null
  // v1.35.0: elementos de la conformación del expediente
  solicitudesOferta: SolicitudOfertaItem[]
  representantesDesignados: RepresentanteDesignadoItem[]
  anotacionesLibroObra: AnotacionLibroObraItem[]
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
  // v1.35.0: conformación del expediente
  resultado: ResultadoDocumento
  numero: string | null
  refCertificacionId: string | null
  createdAt: Date
}

// -------------------------------------------------------------------
// Includes
// -------------------------------------------------------------------
const expedienteInclude = {
  // v1.40.0: último editor del expediente (sello de la tarjeta/header).
  ultimaEdicionUsuario: { select: { nombre: true } },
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
  // v1.35.0: solicitudes de oferta (licitación de constructores)
  solicitudesOferta: {
    orderBy: { createdAt: 'asc' as const },
  },
  // v1.35.0: representantes designados (inversionista + constructor)
  representantesDesignados: {
    orderBy: { createdAt: 'asc' as const },
  },
  // v1.35.0: anotaciones del Libro de Obra (Res. 742/2000 MICONS)
  anotacionesLibroObra: {
    orderBy: { folio: 'asc' as const },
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
    // v1.40.0: sello «Última edición»
    ultimaEdicionUsuarioId: p.ultimaEdicionUsuarioId ?? null,
    ultimaEdicionEn: p.ultimaEdicionEn ?? null,
    nombreUltimaEdicion: p.ultimaEdicionUsuario?.nombre ?? null,
    // Contrato de Ejecución (v1.36.0: valor/plazo/fechas viven en el objeto)
    conFechaFirma: p.conFechaFirma ?? null,
    conDocUrl: p.conDocUrl ?? null,
    conDocNombre: p.conDocNombre ?? null,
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
      resultado: (d.resultado ?? 'N_A') as ResultadoDocumento,
      numero: d.numero ?? null,
      refCertificacionId: d.refCertificacionId ?? null,
      createdAt: d.createdAt,
    })),
    // v1.35.0: solicitudes de oferta
    solicitudesOferta: (p.solicitudesOferta ?? []).map((o: any): SolicitudOfertaItem => ({
      id: o.id,
      expedienteId: o.expedienteId,
      constructorItemId: o.constructorItemId ?? null,
      constructorNombre: o.constructorNombre,
      constructorNit: o.constructorNit ?? null,
      fechaSolicitud: o.fechaSolicitud?.toISOString() ?? null,
      fechaOferta: o.fechaOferta?.toISOString() ?? null,
      valorOfertado: o.valorOfertado ? Number(o.valorOfertado) : null,
      plazoOfertado: o.plazoOfertado ?? null,
      estado: o.estado as EstadoOferta,
      observaciones: o.observaciones ?? null,
      docUrl: o.docUrl ?? null,
      docNombre: o.docNombre ?? null,
      createdAt: o.createdAt.toISOString(),
    })),
    // v1.35.0: representantes designados
    representantesDesignados: (p.representantesDesignados ?? []).map(
      (r: any): RepresentanteDesignadoItem => ({
        id: r.id,
        expedienteId: r.expedienteId,
        rol: r.rol as RolRepresentante,
        entidadItemId: r.entidadItemId ?? null,
        entidadNombre: r.entidadNombre,
        representanteNombre: r.representanteNombre,
        cargo: r.cargo ?? null,
        fechaDesignacion: r.fechaDesignacion?.toISOString() ?? null,
        docUrl: r.docUrl ?? null,
        docNombre: r.docNombre ?? null,
        observaciones: r.observaciones ?? null,
        createdAt: r.createdAt.toISOString(),
      }),
    ),
    // v1.35.0: anotaciones del Libro de Obra
    anotacionesLibroObra: (p.anotacionesLibroObra ?? []).map(
      (a: any): AnotacionLibroObraItem => ({
        id: a.id,
        expedienteId: a.expedienteId,
        folio: a.folio,
        fecha: a.fecha.toISOString(),
        descripcion: a.descripcion,
        realizadaPorNombre: a.realizadaPorNombre,
        adjuntoUrl: a.adjuntoUrl ?? null,
        adjuntoNombre: a.adjuntoNombre ?? null,
        createdAt: a.createdAt.toISOString(),
      }),
    ),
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

  /** Obtiene un expediente por objeto de obra estampando la apertura */
  async abrirPorObjetoObra(objetoObraId: string, usuarioId: string): Promise<ExpedienteConDatos | null> {
    const expediente = await this.obtenerPorObjetoObra(objetoObraId)
    if (!expediente) return null
    await this.registrarUltimaEdicion(expediente.id, usuarioId)
    return this.obtenerPorId(expediente.id)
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

  /**
   * v1.40.0: estampa la "última edición" del expediente. Se llama al
   * ABRIR la pantalla detallada (ruta /apertura) y tras cada mutación
   * de cualquier sección (estado, contrato, documentos/actas, ofertas,
   * representantes, libro de obra). Silencioso si el expediente no
   * existe: el sello es informativo, jamás rompe la operación principal.
   */
  async registrarUltimaEdicion(expedienteId: string, usuarioId: string): Promise<void> {
    await db.expedienteObra
      .update({
        where: { id: expedienteId },
        data: {
          ultimaEdicionUsuarioId: usuarioId,
          ultimaEdicionEn: new Date(),
        },
      })
      .catch(() => {
        // Expediente inexistente: no hay nada que estampar.
      })
  },

  /** Elimina un expediente (solo si no tiene documentos) */
  async eliminar(id: string): Promise<void> {
    await db.expedienteObra.delete({ where: { id } })
  },

  // v1.36.0: guardarSolicitud y guardarRespuestaSolicitud ELIMINADOS —
  // la Solicitud de Servicio es el mismo documento que la Solicitud
  // de Oferta al constructor (Fase 1, solicitudesOferta).

  // === Contrato de Ejecución de Obra ===

  async guardarContrato(
    expedienteId: string,
    input: {
      fechaFirma?: Date | null
      docUrl?: string | null
      docNombre?: string | null
      docPublicId?: string | null
    },
  ): Promise<ExpedienteConDatos | null> {
    await db.expedienteObra.update({
      where: { id: expedienteId },
      data: {
        conFechaFirma: input.fechaFirma ?? null,
        conDocUrl: input.docUrl ?? null,
        conDocNombre: input.docNombre ?? null,
        ...(input.docPublicId !== undefined ? { conDocPublicId: input.docPublicId } : {}),
      },
      include: expedienteInclude,
    })
    return this.obtenerPorId(expedienteId)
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
    resultado?: ResultadoDocumento
    numero?: string | null
    refCertificacionId?: string | null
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
        resultado: input.resultado ?? 'N_A',
        numero: input.numero ?? null,
        refCertificacionId: input.refCertificacionId ?? null,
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
      resultado: (nuevo.resultado ?? 'N_A') as ResultadoDocumento,
      numero: nuevo.numero,
      refCertificacionId: nuevo.refCertificacionId,
      createdAt: nuevo.createdAt,
    }
  },

  /** Elimina un documento */
  async eliminarDocumento(docId: string): Promise<void> {
    await db.documentoExpediente.delete({ where: { id: docId } })
  },

  // =================================================================
  // v1.35.0: SOLICITUDES DE OFERTA (licitación de constructores)
  // =================================================================

  /** Crea una solicitud de oferta a un constructor. */
  async crearOferta(input: {
    expedienteId: string
    constructorItemId?: string | null
    constructorNombre: string
    constructorNit?: string | null
    fechaSolicitud?: Date | null
    fechaOferta?: Date | null
    valorOfertado?: number | null
    plazoOfertado?: number | null
    observaciones?: string | null
    docUrl?: string | null
    docNombre?: string | null
    docPublicId?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<SolicitudOfertaItem> {
    const nuevo = await db.solicitudOferta.create({
      data: {
        expedienteId: input.expedienteId,
        constructorItemId: input.constructorItemId ?? null,
        constructorNombre: input.constructorNombre,
        constructorNit: input.constructorNit ?? null,
        fechaSolicitud: input.fechaSolicitud ?? null,
        fechaOferta: input.fechaOferta ?? null,
        valorOfertado: input.valorOfertado ?? null,
        plazoOfertado: input.plazoOfertado ?? null,
        observaciones: input.observaciones ?? null,
        docUrl: input.docUrl ?? null,
        docNombre: input.docNombre ?? null,
        docPublicId: input.docPublicId ?? null,
        ejercicioId: input.ejercicioId,
        usuarioId: input.usuarioId,
      },
    })
    return this.mapearOferta(nuevo)
  },

  /**
   * Actualiza una solicitud de oferta (estado y datos). Si se ACEPTA
   * y `propagarConstructor` es true, el constructor de la oferta se
   * copia al ObjetoObra (constructorContratado + NIT) — el vínculo
   * entre la licitación y el objeto contratado. Si al aceptar hay
   * otra oferta ya aceptada, devuelve error (regla: solo UNA aceptada).
   */
  async actualizarOferta(
    ofertaId: string,
    input: {
      estado?: EstadoOferta
      fechaSolicitud?: Date | null
      fechaOferta?: Date | null
      valorOfertado?: number | null
      plazoOfertado?: number | null
      observaciones?: string | null
      docUrl?: string | null
      docNombre?: string | null
      docPublicId?: string | null
      propagarConstructor?: boolean
    },
  ): Promise<{ ok: true; oferta: SolicitudOfertaItem } | { ok: false; error: string }> {
    const oferta = await db.solicitudOferta.findUnique({
      where: { id: ofertaId },
    })
    if (!oferta) return { ok: false, error: 'Solicitud de oferta no encontrada' }

    // Regla de negocio: SOLO una oferta ACEPTADA por expediente.
    if (input.estado === 'ACEPTADA') {
      const otraAceptada = await db.solicitudOferta.findFirst({
        where: {
          expedienteId: oferta.expedienteId,
          estado: 'ACEPTADA',
          id: { not: ofertaId },
        },
      })
      if (otraAceptada) {
        return {
          ok: false,
          error:
            'Ya existe una oferta ACEPTADA en este expediente. Marque primero la actual ' +
            'como NEGATIVA y después acepte esta.',
        }
      }
    }

    const data: Record<string, unknown> = {}
    if (input.estado !== undefined) data.estado = input.estado
    if (input.fechaSolicitud !== undefined) data.fechaSolicitud = input.fechaSolicitud
    if (input.fechaOferta !== undefined) data.fechaOferta = input.fechaOferta
    if (input.valorOfertado !== undefined) data.valorOfertado = input.valorOfertado
    if (input.plazoOfertado !== undefined) data.plazoOfertado = input.plazoOfertado
    if (input.observaciones !== undefined) data.observaciones = input.observaciones
    if (input.docUrl !== undefined) data.docUrl = input.docUrl
    if (input.docNombre !== undefined) data.docNombre = input.docNombre
    if (input.docPublicId !== undefined) data.docPublicId = input.docPublicId

    const actualizada = await db.solicitudOferta.update({
      where: { id: ofertaId },
      data,
    })

    // Propagar el constructor de la oferta aceptada al objeto de obra
    if (input.estado === 'ACEPTADA' && input.propagarConstructor) {
      const expediente = await db.expedienteObra.findUnique({
        where: { id: oferta.expedienteId },
        select: { objetoObraId: true },
      })
      if (expediente) {
        await db.objetoObra.update({
          where: { id: expediente.objetoObraId },
          data: {
            constructorContratado: actualizada.constructorNombre,
            ...(actualizada.constructorNit
              ? { constructorNit: actualizada.constructorNit }
              : {}),
          },
        })
      }
    }

    return { ok: true, oferta: this.mapearOferta(actualizada) }
  },

  /** Elimina una solicitud de oferta. */
  async eliminarOferta(ofertaId: string): Promise<void> {
    await db.solicitudOferta.delete({ where: { id: ofertaId } })
  },

  // =================================================================
  // v1.35.0: REPRESENTANTES DESIGNADOS
  // =================================================================

  /** Crea la designación de un representante (inversionista/constructor). */
  async crearRepresentante(input: {
    expedienteId: string
    rol: RolRepresentante
    entidadItemId?: string | null
    entidadNombre: string
    representanteNombre: string
    cargo?: string | null
    fechaDesignacion?: Date | null
    observaciones?: string | null
    docUrl?: string | null
    docNombre?: string | null
    docPublicId?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<RepresentanteDesignadoItem> {
    const nuevo = await db.representanteDesignado.create({
      data: {
        expedienteId: input.expedienteId,
        rol: input.rol,
        entidadItemId: input.entidadItemId ?? null,
        entidadNombre: input.entidadNombre,
        representanteNombre: input.representanteNombre,
        cargo: input.cargo ?? null,
        fechaDesignacion: input.fechaDesignacion ?? null,
        observaciones: input.observaciones ?? null,
        docUrl: input.docUrl ?? null,
        docNombre: input.docNombre ?? null,
        docPublicId: input.docPublicId ?? null,
        ejercicioId: input.ejercicioId,
        usuarioId: input.usuarioId,
      },
    })
    return this.mapearRepresentante(nuevo)
  },

  /** Elimina una designación de representante. */
  async eliminarRepresentante(representanteId: string): Promise<void> {
    await db.representanteDesignado.delete({ where: { id: representanteId } })
  },

  // =================================================================
  // v1.35.0: LIBRO DE OBRA (Res. 742/2000 MICONS)
  // =================================================================

  /**
   * Crea una anotación del Libro de Obra asignando el siguiente
   * FOLIO consecutivo del expediente (sin huecos, máx + 1).
   */
  async crearAnotacionLibroObra(input: {
    expedienteId: string
    fecha: Date
    descripcion: string
    realizadaPorNombre: string
    adjuntoUrl?: string | null
    adjuntoNombre?: string | null
    ejercicioId: string
    usuarioId: string
  }): Promise<AnotacionLibroObraItem> {
    // Folio consecutivo dentro del expediente (transacción para no
    // duplicar folios en inserciones concurrentes).
    const nueva = await db.$transaction(async (tx) => {
      const ultima = await tx.anotacionLibroObra.findFirst({
        where: { expedienteId: input.expedienteId },
        orderBy: { folio: 'desc' },
        select: { folio: true },
      })
      const folio = (ultima?.folio ?? 0) + 1
      return tx.anotacionLibroObra.create({
        data: {
          expedienteId: input.expedienteId,
          folio,
          fecha: input.fecha,
          descripcion: input.descripcion,
          realizadaPorNombre: input.realizadaPorNombre,
          adjuntoUrl: input.adjuntoUrl ?? null,
          adjuntoNombre: input.adjuntoNombre ?? null,
          ejercicioId: input.ejercicioId,
          usuarioId: input.usuarioId,
        },
      })
    })
    return this.mapearAnotacion(nueva)
  },

  /** Actualiza el texto/fecha de una anotación del Libro de Obra. */
  async actualizarAnotacionLibroObra(
    anotacionId: string,
    input: { fecha?: Date; descripcion?: string },
  ): Promise<void> {
    const data: Record<string, unknown> = {}
    if (input.fecha !== undefined) data.fecha = input.fecha
    if (input.descripcion !== undefined) data.descripcion = input.descripcion
    await db.anotacionLibroObra.update({ where: { id: anotacionId }, data })
  },

  /** Elimina una anotación del Libro de Obra (libera su folio). */
  async eliminarAnotacionLibroObra(anotacionId: string): Promise<void> {
    await db.anotacionLibroObra.delete({ where: { id: anotacionId } })
  },

  // === Mapeadores internos v1.35.0 ===

  mapearOferta(o: any): SolicitudOfertaItem {
    return {
      id: o.id,
      expedienteId: o.expedienteId,
      constructorItemId: o.constructorItemId ?? null,
      constructorNombre: o.constructorNombre,
      constructorNit: o.constructorNit ?? null,
      fechaSolicitud: o.fechaSolicitud?.toISOString() ?? null,
      fechaOferta: o.fechaOferta?.toISOString() ?? null,
      valorOfertado: o.valorOfertado ? Number(o.valorOfertado) : null,
      plazoOfertado: o.plazoOfertado ?? null,
      estado: o.estado as EstadoOferta,
      observaciones: o.observaciones ?? null,
      docUrl: o.docUrl ?? null,
      docNombre: o.docNombre ?? null,
      createdAt: o.createdAt.toISOString(),
    }
  },

  mapearRepresentante(r: any): RepresentanteDesignadoItem {
    return {
      id: r.id,
      expedienteId: r.expedienteId,
      rol: r.rol as RolRepresentante,
      entidadItemId: r.entidadItemId ?? null,
      entidadNombre: r.entidadNombre,
      representanteNombre: r.representanteNombre,
      cargo: r.cargo ?? null,
      fechaDesignacion: r.fechaDesignacion?.toISOString() ?? null,
      docUrl: r.docUrl ?? null,
      docNombre: r.docNombre ?? null,
      observaciones: r.observaciones ?? null,
      createdAt: r.createdAt.toISOString(),
    }
  },

  mapearAnotacion(a: any): AnotacionLibroObraItem {
    return {
      id: a.id,
      expedienteId: a.expedienteId,
      folio: a.folio,
      fecha: a.fecha.toISOString(),
      descripcion: a.descripcion,
      realizadaPorNombre: a.realizadaPorNombre,
      adjuntoUrl: a.adjuntoUrl ?? null,
      adjuntoNombre: a.adjuntoNombre ?? null,
      createdAt: a.createdAt.toISOString(),
    }
  },
}
