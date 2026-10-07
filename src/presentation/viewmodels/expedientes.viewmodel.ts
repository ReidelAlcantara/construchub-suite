// ===================================================================
// VIEWMODEL: Expedientes de Obra
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AnotacionLibroObraItem,
  EstadoExpediente,
  EstadoOferta,
  RepresentanteDesignadoItem,
  ResultadoDocumento,
  RolRepresentante,
  SolicitudOfertaItem,
  TipoDocumentoExpediente,
} from '@/domain/types'

// Re-exportados para comodidad de los componentes de expedientes:
export type {
  AnotacionLibroObraItem,
  RepresentanteDesignadoItem,
  SolicitudOfertaItem,
} from '@/domain/types'

const EXP_KEY = ['expedientes'] as const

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
  // === Solicitud de Servicio ===
  solFechaSolicitud: string | null
  solAlcanceTrabajos: string | null
  solDescripcionObra: string | null
  solFechaRespuesta: string | null
  solAceptada: boolean | null
  solObservacionesResp: string | null
  solDocUrl: string | null
  solDocNombre: string | null
  // === Contrato de Ejecución ===
  conFechaFirma: string | null
  conValorContrato: number | null
  conPlazoEjecucion: number | null
  conFechaInicio: string | null
  conFechaFin: string | null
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
      const res = await fetch('/api/expedientes', { cache: 'no-store' })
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
      const res = await fetch(`/api/expedientes/objeto/${objetoObraId}`)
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
      const res = await fetch(`/api/expedientes/objeto/${input.objetoObraId}`, { cache: 'no-store', 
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
    }) => {
      let res: Response
      if (input.archivo) {
        // Con archivo: multipart/form-data (la API lo sube a Cloudinary)
        const formData = new FormData()
        formData.append('tipo', input.tipo)
        formData.append('titulo', input.titulo)
        if (input.descripcion) formData.append('descripcion', input.descripcion)
        if (input.fecha) formData.append('fecha', input.fecha)
        if (input.resultado) formData.append('resultado', input.resultado)
        if (input.numero) formData.append('numero', input.numero)
        if (input.refCertificacionId) formData.append('refCertificacionId', input.refCertificacionId)
        formData.append('archivo', input.archivo)
        res = await fetch(`/api/expedientes/${input.expedienteId}/documentos`, {
          cache: 'no-store',
          method: 'POST',
          body: formData,
        })
      } else {
        // Sin archivo: JSON con url opcional
        res = await fetch(`/api/expedientes/${input.expedienteId}/documentos`, { cache: 'no-store',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        })
      }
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
      const res = await fetch(`/api/expedientes/${input.expedienteId}/documentos/${input.docId}`, { cache: 'no-store', 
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
    // v1.35.0: resumen de solicitud/contrato para la conformación
    solFechaSolicitud: string | null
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
        `/api/expedientes/detallado?objetoObraId=${objetoObraId}`,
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
// HOOKS: Solicitud de Servicio y Contrato
// ===================================================================

/**
 * Guarda la Solicitud de Servicio (con o sin archivo).
 * Usa multipart/form-data si hay archivo, JSON si no.
 */
export function useGuardarSolicitud() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      expedienteId: string
      fechaSolicitud?: string | null
      alcanceTrabajos?: string | null
      descripcionObra?: string | null
      archivo?: File | null
    }) => {
      const formData = new FormData()
      formData.append('fechaSolicitud', input.fechaSolicitud ?? '')
      formData.append('alcanceTrabajos', input.alcanceTrabajos ?? '')
      formData.append('descripcionObra', input.descripcionObra ?? '')
      if (input.archivo) formData.append('archivo', input.archivo)

      const res = await fetch(`/api/expedientes/${input.expedienteId}/solicitud`, {
        method: 'PATCH',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al guardar solicitud')
      return data.expediente
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXP_KEY, refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['expediente'] })
      qc.invalidateQueries({ queryKey: ['expediente-detallado'] })
    },
  })
}

/**
 * Guarda el Contrato de Ejecución de Obra (con o sin archivo).
 */
export function useGuardarContrato() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      expedienteId: string
      fechaFirma?: string | null
      valorContrato?: string | null
      plazoEjecucion?: string | null
      fechaInicio?: string | null
      fechaFin?: string | null
      archivo?: File | null
    }) => {
      const formData = new FormData()
      formData.append('fechaFirma', input.fechaFirma ?? '')
      formData.append('valorContrato', input.valorContrato ?? '')
      formData.append('plazoEjecucion', input.plazoEjecucion ?? '')
      formData.append('fechaInicio', input.fechaInicio ?? '')
      formData.append('fechaFin', input.fechaFin ?? '')
      if (input.archivo) formData.append('archivo', input.archivo)

      const res = await fetch(`/api/expedientes/${input.expedienteId}/contrato`, {
        method: 'PATCH',
        body: formData,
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
    }) => {
      const formData = new FormData()
      formData.append('constructorNombre', input.constructorNombre)
      if (input.constructorItemId) formData.append('constructorItemId', input.constructorItemId)
      if (input.constructorNit) formData.append('constructorNit', input.constructorNit)
      if (input.fechaSolicitud) formData.append('fechaSolicitud', input.fechaSolicitud)
      if (input.fechaOferta) formData.append('fechaOferta', input.fechaOferta)
      if (input.valorOfertado) formData.append('valorOfertado', input.valorOfertado)
      if (input.plazoOfertado) formData.append('plazoOfertado', input.plazoOfertado)
      if (input.observaciones) formData.append('observaciones', input.observaciones)
      if (input.archivo) formData.append('archivo', input.archivo)

      const res = await fetch(`/api/expedientes/${input.expedienteId}/ofertas`, {
        method: 'POST',
        body: formData,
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
    }) => {
      const formData = new FormData()
      if (input.estado) formData.append('estado', input.estado)
      if (input.fechaSolicitud !== undefined) formData.append('fechaSolicitud', input.fechaSolicitud ?? '')
      if (input.fechaOferta !== undefined) formData.append('fechaOferta', input.fechaOferta ?? '')
      if (input.valorOfertado !== undefined) formData.append('valorOfertado', input.valorOfertado ?? '')
      if (input.plazoOfertado !== undefined) formData.append('plazoOfertado', input.plazoOfertado ?? '')
      if (input.observaciones !== undefined) formData.append('observaciones', input.observaciones ?? '')
      if (input.propagarConstructor) formData.append('propagarConstructor', 'true')
      if (input.archivo) formData.append('archivo', input.archivo)

      const res = await fetch(
        `/api/expedientes/${input.expedienteId}/ofertas/${input.ofertaId}`,
        { method: 'PATCH', body: formData },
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
        `/api/expedientes/${input.expedienteId}/ofertas/${input.ofertaId}`,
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
    }) => {
      const formData = new FormData()
      formData.append('rol', input.rol)
      formData.append('entidadNombre', input.entidadNombre)
      formData.append('representanteNombre', input.representanteNombre)
      if (input.entidadItemId) formData.append('entidadItemId', input.entidadItemId)
      if (input.cargo) formData.append('cargo', input.cargo)
      if (input.fechaDesignacion) formData.append('fechaDesignacion', input.fechaDesignacion)
      if (input.observaciones) formData.append('observaciones', input.observaciones)
      if (input.archivo) formData.append('archivo', input.archivo)

      const res = await fetch(`/api/expedientes/${input.expedienteId}/representantes`, {
        method: 'POST',
        body: formData,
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
        `/api/expedientes/${input.expedienteId}/representantes/${input.representanteId}`,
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
    }) => {
      const formData = new FormData()
      formData.append('fecha', input.fecha)
      formData.append('descripcion', input.descripcion)
      if (input.archivo) formData.append('archivo', input.archivo)

      const res = await fetch(`/api/expedientes/${input.expedienteId}/libro-obra`, {
        method: 'POST',
        body: formData,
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
        `/api/expedientes/${input.expedienteId}/libro-obra/${input.anotacionId}`,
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
