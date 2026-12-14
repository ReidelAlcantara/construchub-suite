// ===================================================================
// VIEWMODEL: Expedientes de Obra
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { subirArchivoDirectoCloudinary } from '../../lib/subida-directa'
import type {
  AnotacionLibroObraItem,
  EstadoExpediente,
  EstadoOferta,
  RepresentanteDesignadoItem,
  ResultadoDocumento,
  RolRepresentante,
  SolicitudOfertaItem,
  TipoDocumentoExpediente,
} from '../../domain/types'
import { rutaInterna } from '../../rutas'

// Re-exportados para comodidad de los componentes de expedientes:
export type {
  AnotacionLibroObraItem,
  RepresentanteDesignadoItem,
  SolicitudOfertaItem,
} from '../../domain/types'

const EXP_KEY = ['expedientes'] as const

// ===================================================================
// v1.43.2 — SUBIDA DIRECTA DE ANEXOS (Cloudinary firmado)
// ===================================================================
// Los anexos del expediente (acta de inicio, dictámenes, contrato,
// ofertas, representantes, libro de obra) ya NO viajan como multipart
// al servidor: Vercel limita el CUERPO de las funciones a ~4.5 MB y
// los PDF escaneados típicos (5-15 MB) morían con 413
// FUNCTION_PAYLOAD_TOO_LARGE aunque la app declarara 10 MB. Ahora el
// archivo sube DIRECTO a Cloudinary con una firma del servidor
// (/api/uploads/sign + XHR con progreso real) y el documento se
// guarda por JSON con la URL pública resultante. Compartido por la
// web y la app de escritorio (misma vista/mismo código).
// ===================================================================

/** Sube el anexo (si viene) directo a Cloudinary y devuelve los
 *  campos listos para el JSON del documento. */
async function subirAnexo(
  archivo: File | null | undefined,
  carpeta: string,
  onProgreso?: (porcentaje: number) => void,
): Promise<{ url: string; nombreArchivo: string; publicId: string } | null> {
  if (!archivo) return null
  const subida = await subirArchivoDirectoCloudinary(archivo, carpeta, onProgreso)
  return { url: subida.url, nombreArchivo: archivo.name, publicId: subida.publicId }
}

export interface DocumentoItem {
  id: string
  expedienteId: string
  tipo: TipoDocumentoExpediente
  titulo: string
  descripcion: string | null
  fecha: string
  url: string | null
  nombreArchivo: string | null
  // v1.35.0: conformación del expediente
  resultado: ResultadoDocumento
  numero: string | null
  refCertificacionId: string | null
  createdAt: string
}

export interface ExpedienteItem {
  id: string
  objetoObraId: string
  estado: EstadoExpediente
  observaciones: string | null
  fechaApertura: string
  fechaCierre: string | null
  createdAt: string
  updatedAt: string
  // v1.40.0: sello «Última edición» del expediente (quién lo abrió o
  // modificó por última vez y cuándo; null si aún sin sello).
  ultimaEdicionUsuarioId: string | null
  ultimaEdicionEn: string | null
  nombreUltimaEdicion: string | null
  // v1.36.0: la Solicitud de Servicio desaparece — es el mismo
  // documento que la Solicitud de Oferta al constructor (Fase 1).
  // === Contrato de Ejecución (valores vinculados al objeto de obra) ===
  conFechaFirma: string | null
  conDocUrl: string | null
  conDocNombre: string | null
  // v1.35.0: elementos de la conformación del expediente
  solicitudesOferta: SolicitudOfertaItem[]
  representantesDesignados: RepresentanteDesignadoItem[]
  anotacionesLibroObra: AnotacionLibroObraItem[]
  // Datos del objeto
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
  documentos: DocumentoItem[]
  totalDocumentos: number
}

export function useExpedientes() {
  return useQuery({
    queryKey: EXP_KEY,
    queryFn: async () => {
      const res = await fetch(rutaInterna('/api/expedientes'), { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar expedientes')
      const data = await res.json()
      return data.expedientes as ExpedienteItem[]
    },
  })
}

export function useExpedientePorObjeto(objetoObraId: string | null) {
  return useQuery({
    queryKey: ['expediente', objetoObraId] as const,
    queryFn: async () => {
      if (!objetoObraId) return null
      const res = await fetch(rutaInterna(`/api/expedientes/objeto/${objetoObraId}`))
      if (!res.ok) throw new Error('Error al cargar expediente')
      const data = await res.json()
      return data.expediente as ExpedienteItem
    },
    enabled: !!objetoObraId,
  })
}

export function useActualizarExpediente() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      objetoObraId: string
      estado?: EstadoExpediente
      observaciones?: string
    }) => {
      const res = await fetch(rutaInterna(`/api/expedientes/objeto/${input.objetoObraId}`), { cache: 'no-store', 
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: input.estado, observaciones: input.observaciones }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.expediente
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
    },
  })
}

export function useAgregarDocumento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      expedienteId: string
      tipo: TipoDocumentoExpediente
      titulo: string
      descripcion?: string
      fecha?: string
      url?: string
      nombreArchivo?: string
      // v1.35.0: conformación
      resultado?: ResultadoDocumento
      numero?: string
      refCertificacionId?: string
      archivo?: File | null
      /** Progreso de subida 0-100 (XHR directo a Cloudinary). */
      onProgreso?: (porcentaje: number) => void
    }) => {
      // v1.43.2: subida directa a Cloudinary (burla el límite ~4.5 MB
      // del cuerpo en Vercel) y registro del documento por JSON.
      const anexo = await subirAnexo(
        input.archivo,
        'construchub/expedientes/documentos',
        input.onProgreso,
      )
      const res = await fetch(rutaInterna(`/api/expedientes/${input.expedienteId}/documentos`), { cache: 'no-store',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: input.tipo,
          titulo: input.titulo,
          descripcion: input.descripcion,
          fecha: input.fecha,
          resultado: input.resultado,
          numero: input.numero,
          refCertificacionId: input.refCertificacionId,
          url: anexo?.url ?? input.url,
          nombreArchivo: anexo?.nombreArchivo ?? input.nombreArchivo,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data.documento
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
    },
  })
}

export function useEliminarDocumento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { expedienteId: string; docId: string }) => {
      const res = await fetch(rutaInterna(`/api/expedientes/${input.expedienteId}/documentos/${input.docId}`), { cache: 'no-store', 
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
    },
  })
}

// ===================================================================
// EXPEDIENTE DETALLADO (ultradetallado)
// ===================================================================

export interface ExpedienteDetalladoData {
  objeto: {
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
    constructorNit: string | null
    entidadInversionistaNombre: string | null
    entidadInversionistaNit: string | null
    obraId: string
    obra: {
      id: string
      nombre: string
      instalacionHotelera: string
      cadenaHotelera: string
      habitacionesTotales: number
    }
    nombreResponsable: string
    ejercicioAnio: number
    // v1.35.0: vínculos del expediente con el cronograma del objeto
    fechaInicio: string | null
    fechaFin: string | null
    terminada: boolean
    fechaFinReal: string | null
  }
  finanzas: {
    valorContratoInicial: number
    suplementos: number
    valorTotalContratado: number
    totalCertificado: number
    pendientePorFacturar: number
    cantidadCertificaciones: number
    cantidadPagadas: number
    cantidadPendientes: number
    totalPagado: number
    totalPendientePago: number
  }
  certificaciones: Array<{
    id: string
    fecha: string
    mes: string
    numeroFactura: string | null
    constructorNombre: string | null
    elaboradoPorNombre: string | null
    aprobadoPorNombre: string | null
    valorCertificado: number
    descuentoMateriales: number
    totalFactura: number
    factor: number | null
    valorCalculado: number | null
    pagada: boolean
    fechaPago: string | null
    mesPago: string | null
    estado: string
    observaciones: string | null
  }>
  cartasLimites: Array<{
    id: string
    especialidad: string
    codigo: string
    titulo: string
    moneda: string
    estado: string
    valorTotal: number
    cantidadItems: number
  }>
  areasEjecucion: {
    cantidadAreas: number
    valorTotal: number
    tiposTrabajo: string[]
  }
  vales: Array<{
    id: string
    fecha: string
    estado: string
    clienteNombre: string | null
    observaciones: string | null
  }>
  facturasComerciales: Array<{
    id: string
    fecha: string
    estado: string
    clienteNombre: string | null
    observaciones: string | null
  }>
  fotos: Array<{
    id: string
    url: string
    nombre: string
    periodo: string
    fecha: string
    descripcion: string | null
  }>
  expediente: {
    id: string
    estado: string
    observaciones: string | null
    fechaApertura: string
    fechaCierre: string | null
    // v1.36.0: contrato del expediente (los valores viven en el objeto)
    conFechaFirma: string | null
    conDocUrl: string | null
    documentos: Array<{
      id: string
      tipo: string
      titulo: string
      descripcion: string | null
      fecha: string
      url: string | null
      nombreArchivo: string | null
      // v1.35.0: conformación
      resultado: string
      numero: string | null
      refCertificacionId: string | null
      certificacionMes: string | null
      certificacionNumeroFactura: string | null
    }>
    // v1.35.0: elementos de la conformación
    solicitudesOferta: SolicitudOfertaItem[]
    representantesDesignados: RepresentanteDesignadoItem[]
    anotacionesLibroObra: AnotacionLibroObraItem[]
  } | null
}

export function useExpedienteDetallado(objetoObraId: string | null) {
  return useQuery({
    queryKey: ['expediente-detallado', objetoObraId],
    queryFn: async (): Promise<ExpedienteDetalladoData> => {
      const res = await fetch(
        rutaInterna(`/api/expedientes/detallado?objetoObraId=${objetoObraId}`),
        { cache: 'no-store' },
      )
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar expediente detallado')
      }
      return res.json()
    },
    enabled: !!objetoObraId,
    staleTime: 0,
  })
}

// ===================================================================
// HOOKS: Contrato de Ejecución (fecha de firma + documento anexo;
// los valores del contrato viven vinculados al objeto de obra)
// ===================================================================

/**
 * Guarda el Contrato de Ejecución de Obra (con o sin archivo).
 * v1.36.0: valor, plazo y fechas ya NO se registran aquí — son los
 * mismos del registro del objeto de obra (única fuente de verdad).
 */
export function useGuardarContrato() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      expedienteId: string
      fechaFirma?: string | null
      archivo?: File | null
      /** Progreso de subida 0-100 (XHR directo a Cloudinary). */
      onProgreso?: (porcentaje: number) => void
    }) => {
      // v1.43.2: subida directa del contrato a Cloudinary + JSON.
      const anexo = await subirAnexo(
        input.archivo,
        'construchub/expedientes/contratos',
        input.onProgreso,
      )
      const res = await fetch(rutaInterna(`/api/expedientes/${input.expedienteId}/contrato`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fechaFirma: input.fechaFirma ?? null,
          docUrl: anexo?.url,
          docNombre: anexo?.nombreArchivo,
          docPublicId: anexo?.publicId,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al guardar contrato')
      return data.expediente
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY, refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
    },
  })
}

// ===================================================================
// v1.35.0 — HOOKS: Solicitudes de Oferta (licitación de constructores)
// ===================================================================

/** Crea una solicitud de oferta a un constructor (con archivo opcional). */
export function useCrearOferta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      expedienteId: string
      constructorItemId?: string | null
      constructorNombre: string
      constructorNit?: string | null
      fechaSolicitud?: string | null
      fechaOferta?: string | null
      valorOfertado?: string | null
      plazoOfertado?: string | null
      observaciones?: string | null
      archivo?: File | null
      /** Progreso de subida 0-100 (XHR directo a Cloudinary). */
      onProgreso?: (porcentaje: number) => void
    }) => {
      // v1.43.2: subida directa de la oferta a Cloudinary + JSON.
      const anexo = await subirAnexo(
        input.archivo,
        'construchub/expedientes/ofertas',
        input.onProgreso,
      )
      const res = await fetch(rutaInterna(`/api/expedientes/${input.expedienteId}/ofertas`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          constructorItemId: input.constructorItemId,
          constructorNombre: input.constructorNombre,
          constructorNit: input.constructorNit,
          fechaSolicitud: input.fechaSolicitud,
          fechaOferta: input.fechaOferta,
          valorOfertado: input.valorOfertado,
          plazoOfertado: input.plazoOfertado,
          observaciones: input.observaciones,
          docUrl: anexo?.url,
          docNombre: anexo?.nombreArchivo,
          docPublicId: anexo?.publicId,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al crear oferta')
      return data.oferta as SolicitudOfertaItem
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
      qc.invalidateQueries({ queryKey: ['objetos'] })
    },
  })
}

/** Actualiza una oferta: estado (aceptar/negar), datos o documento. */
export function useActualizarOferta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      expedienteId: string
      ofertaId: string
      estado?: EstadoOferta
      fechaSolicitud?: string | null
      fechaOferta?: string | null
      valorOfertado?: string | null
      plazoOfertado?: string | null
      observaciones?: string | null
      propagarConstructor?: boolean
      archivo?: File | null
      /** Progreso de subida 0-100 (XHR directo a Cloudinary). */
      onProgreso?: (porcentaje: number) => void
    }) => {
      // v1.43.2: subida directa del documento de la oferta + JSON.
      const anexo = await subirAnexo(
        input.archivo,
        'construchub/expedientes/ofertas',
        input.onProgreso,
      )
      const res = await fetch(
        rutaInterna(`/api/expedientes/${input.expedienteId}/ofertas/${input.ofertaId}`),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            estado: input.estado,
            fechaSolicitud: input.fechaSolicitud,
            fechaOferta: input.fechaOferta,
            valorOfertado: input.valorOfertado,
            plazoOfertado: input.plazoOfertado,
            observaciones: input.observaciones,
            propagarConstructor: input.propagarConstructor,
            docUrl: anexo?.url,
            docNombre: anexo?.nombreArchivo,
            docPublicId: anexo?.publicId,
          }),
        },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al actualizar oferta')
      return data.oferta as SolicitudOfertaItem
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
      qc.invalidateQueries({ queryKey: ['objetos'] })
      qc.invalidateQueries({ queryKey: ['obras'] })
    },
  })
}

/** Elimina una solicitud de oferta. */
export function useEliminarOferta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { expedienteId: string; ofertaId: string }) => {
      const res = await fetch(
        rutaInterna(`/api/expedientes/${input.expedienteId}/ofertas/${input.ofertaId}`),
        { method: 'DELETE' },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al eliminar oferta')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
    },
  })
}

// ===================================================================
// v1.35.0 — HOOKS: Representantes Designados
// ===================================================================

/** Crea la designación de un representante (con documento opcional). */
export function useCrearRepresentante() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      expedienteId: string
      rol: RolRepresentante
      entidadItemId?: string | null
      entidadNombre: string
      representanteNombre: string
      cargo?: string | null
      fechaDesignacion?: string | null
      observaciones?: string | null
      archivo?: File | null
      /** Progreso de subida 0-100 (XHR directo a Cloudinary). */
      onProgreso?: (porcentaje: number) => void
    }) => {
      // v1.43.2: subida directa del documento de designación + JSON.
      const anexo = await subirAnexo(
        input.archivo,
        'construchub/expedientes/representantes',
        input.onProgreso,
      )
      const res = await fetch(rutaInterna(`/api/expedientes/${input.expedienteId}/representantes`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rol: input.rol,
          entidadItemId: input.entidadItemId,
          entidadNombre: input.entidadNombre,
          representanteNombre: input.representanteNombre,
          cargo: input.cargo,
          fechaDesignacion: input.fechaDesignacion,
          observaciones: input.observaciones,
          docUrl: anexo?.url,
          docNombre: anexo?.nombreArchivo,
          docPublicId: anexo?.publicId,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al crear designación')
      return data.representante as RepresentanteDesignadoItem
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
    },
  })
}

/** Elimina una designación de representante. */
export function useEliminarRepresentante() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { expedienteId: string; representanteId: string }) => {
      const res = await fetch(
        rutaInterna(`/api/expedientes/${input.expedienteId}/representantes/${input.representanteId}`),
        { method: 'DELETE' },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al eliminar designación')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
    },
  })
}

// ===================================================================
// v1.35.0 — HOOKS: Libro de Obra (Res. 742/2000 MICONS)
// ===================================================================

/** Agrega una anotación al Libro de Obra (folio automático). */
export function useAgregarAnotacionLibro() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      expedienteId: string
      fecha: string
      descripcion: string
      archivo?: File | null
      /** Progreso de subida 0-100 (XHR directo a Cloudinary). */
      onProgreso?: (porcentaje: number) => void
    }) => {
      // v1.43.2: subida directa de la foto del libro + JSON.
      const anexo = await subirAnexo(
        input.archivo,
        'construchub/expedientes/libro-obra',
        input.onProgreso,
      )
      const res = await fetch(rutaInterna(`/api/expedientes/${input.expedienteId}/libro-obra`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fecha: input.fecha,
          descripcion: input.descripcion,
          adjuntoUrl: anexo?.url,
          adjuntoNombre: anexo?.nombreArchivo,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al agregar anotación')
      return data.anotacion as AnotacionLibroObraItem
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
    },
  })
}

/** Elimina una anotación del Libro de Obra. */
export function useEliminarAnotacionLibro() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { expedienteId: string; anotacionId: string }) => {
      const res = await fetch(
        rutaInterna(`/api/expedientes/${input.expedienteId}/libro-obra/${input.anotacionId}`),
        { method: 'DELETE' },
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al eliminar anotación')
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
    },
  })
}
