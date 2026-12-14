// ===================================================================
// VIEWMODEL: Informes
// ===================================================================
// Hook para obtener el informe completo de un objeto de obra.
// ===================================================================

'use client'

import { useQuery } from '@tanstack/react-query'
import type { InfoCronograma, ModalidadInfo } from '../../domain/cronograma'
import { useModalidadDias } from '../hooks/use-modalidad-dias'
import { rutaInterna } from '../../rutas'

export interface InformeObjetoData {
  objeto: {
    id: string
    nombre: string
    constructorContratado: string
    constructorNit: string | null
    numeroContrato: string
    entidadInversionistaNombre: string | null
    entidadInversionistaNit: string | null
    obra: {
      id: string
      nombre: string
      instalacionHotelera: string
      cadenaHotelera: string
      habitacionesTotales: number
    }
    usuario: { id: string; nombre: string }
    ejercicio: { id: string; anio: number; nombre: string }
    createdAt: string
    // Cronograma de ejecución registrado en el objeto (v1.20.0).
    fechaInicio: string | null
    fechaFin: string | null
    terminada: boolean
    fechaFinReal: string | null
  }
  /**
   * Estado del cronograma de ejecución del objeto, calculado en el
   * servidor con domain/cronograma (según la modalidad de conteo)
   * + progreso [0..1].
   */
  cronograma: InfoCronograma & { progreso: number | null }
  /** Cómo se contaron los días del plazo (v1.21.0) — etiqueta y
   * explicación de la modalidad usada por el servidor. */
  cronogramaModalidad: ModalidadInfo
  /**
   * Último Informe de Ejecución de Inversiones elaborado para el
   * objeto (v1.23.0): registro histórico con actores, cronograma
   * (plan 100% / real %) y la redacción del estado de la inversión,
   * suministros y afectaciones en su fecha. Null si nunca hubo.
   */
  ultimoInformeEjecucion: {
    id: string
    fecha: string
    elaboradoPor: string | null
    inversionista: string | null
    operador: string | null
    nombreObjeto: string
    ejecutor: string | null
    cronogramaInicio: string | null
    cronogramaFin: string | null
    cronogramaModalidad: string
    cronogramaDiasTotales: number | null
    cronogramaDiasTranscurridos: number | null
    cronogramaPorcientoReal: number | null
    cronogramaSituacion: string | null
    estadoInversion: string
    estadoSuministros: string
    afectaciones: string
    createdAt: string
  } | null
  finanzas: {
    valorContratoInicial: number
    suplementos: {
      suplemento1: number
      suplemento2: number
      suplemento3: number
      suplemento4: number
    }
    valorTotalContratado: number
    totalCertificado: number
    totalCertificadoBruto: number
    totalDescuentoMateriales: number
    pendientePorFacturar: number
    sobregirado: boolean
    totalPagado: number
    totalPendientePago: number
    porcentajeEjecucion: number
    porcentajePagado: number
    cantidadCertificaciones: number
    cantidadPagadas: number
    cantidadPendientes: number
  }
  certificaciones: Array<{
    id: string
    fecha: string
    mes: string
    numeroFactura: string | null
    valorCertificado: number
    descuentoMateriales: number
    totalFactura: number
    factor: number | null
    valorCalculado: number | null
    pagada: boolean
    estado: string
    constructorItem?: { id: string; nombre: string } | null
    elaboradoPor?: { id: string; nombre: string } | null
    aprobadoPor?: { id: string; nombre: string } | null
    observaciones: string | null
  }>
  almacen: {
    vales: Array<{
      id: string
      fecha: string
      estado: string
      cliente?: { id: string; nombre: string } | null
      totalMateriales: number
      cantidadMateriales: number
      observaciones: string | null
    }>
    totalVales: number
    cantidadVales: number
    ofertas: Array<{
      id: string
      fecha: string
      estado: string
      cliente?: { id: string; nombre: string } | null
      observaciones: string | null
      asociadoAFactura: boolean
    }>
    cantidadOfertas: number
    facturasComerciales: Array<{
      id: string
      fecha: string
      estado: string
      cliente?: { id: string; nombre: string } | null
      observaciones: string | null
    }>
    cantidadFacturasComerciales: number
  }
  adjuntos: Array<{
    id: string
    nombre: string
    url: string
    tamaño: number
    mimeType: string
    createdAt: string
  }>
  tendenciaMensual: Array<{
    mes: string
    valor: number
    pagado: number
    pendiente: number
  }>
  alertas: Array<{ tipo: 'warning' | 'danger' | 'info'; mensaje: string }>
}

export function useInformeObjeto(objetoId: string | null) {
  // Modalidad de conteo (v1.21.0): se envía al servidor para que
  // el informe respete la preferencia del negocio elegida en el
  // selector del cronograma. Cambiar la modalidad refresca el
  // informe (misma queryKey + modalidad).
  const { modalidad } = useModalidadDias()

  return useQuery({
    queryKey: ['informe-objeto', objetoId, modalidad],
    queryFn: async (): Promise<InformeObjetoData> => {
      if (!objetoId) throw new Error('objetoId requerido')
      const res = await fetch(rutaInterna(`/api/informes/objeto/${objetoId}?modalidad=${modalidad}`))
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar informe')
      }
      return res.json()
    },
    enabled: !!objetoId,
    staleTime: 5 * 60 * 1000, // 5 min de caché
  })
}

// ===================================================================
// Informe comparativo de ejercicio (cross-objeto)
// ===================================================================

export interface ObjetoComparativa {
  id: string
  nombre: string
  constructorContratado: string
  constructorNit: string | null
  entidadInversionistaNombre: string | null
  entidadInversionistaNit: string | null
  numeroContrato: string
  obra: { id: string; nombre: string; instalacionHotelera: string; cadenaHotelera: string }
  usuario: { id: string; nombre: string }
  valorContratoInicial: number
  suplementos: number
  valorTotalContratado: number
  totalCertificado: number
  totalPagado: number
  totalPendientePago: number
  pendientePorFacturar: number
  sobregirado: boolean
  porcentajeEjecucion: number
  porcentajePagado: number
  cantidadCertificaciones: number
  estado: 'sobregirado' | 'en_presupuesto' | 'sin_certificar' | 'totalmente_certificado'
}

export interface InformeEjercicioData {
  ejercicio: { id: string; anio: number | null }
  objetos: ObjetoComparativa[]
  ranking: ObjetoComparativa[]
  distribucion: {
    sobregirado: number
    en_presupuesto: number
    sin_certificar: number
    totalmente_certificado: number
  }
  topConstructores: Array<{
    nombre: string
    totalContratado: number
    totalCertificado: number
    cantidadObjetos: number
  }>
  totales: {
    cantidadObjetos: number
    valorTotalContratado: number
    totalCertificado: number
    totalPagado: number
    totalPendientePago: number
    pendientePorFacturar: number
    porcentajeEjecucion: number
    porcentajePagado: number
  }
}

export function useInformeEjercicio() {
  return useQuery({
    queryKey: ['informe-ejercicio'],
    queryFn: async (): Promise<InformeEjercicioData> => {
      const res = await fetch(rutaInterna('/api/informes/ejercicio'), { cache: 'no-store' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar informe')
      }
      return res.json()
    },
    staleTime: 5 * 60 * 1000, // 5 min de caché
  })
}

// ===================================================================
// Informe de Certificaciones (tabla pivote mes × objeto)
// ===================================================================

export interface ObjetoPivote {
  objetoId: string
  objetoNombre: string
  obraNombre: string
  constructorNombre: string | null
  meses: number[]
  total: number
  totalPagado: number
  totalPendiente: number
  cantidadCertificaciones: number
}

export interface InformeCertificacionesData {
  ejercicio: { id: string; anio: number | null }
  meses: string[]
  objetos: ObjetoPivote[]
  totalesPorMes: number[]
  intensidadMeses: number[]
  totales: {
    cantidadObjetos: number
    cantidadCertificaciones: number
    totalCertificado: number
    totalPagado: number
    totalPendiente: number
  }
  distribucionPago: {
    pagadas: number
    pendientes: number
  }
}

export function useInformeCertificaciones(filtros?: { obraId?: string; pagada?: boolean }) {
  const params = new URLSearchParams()
  if (filtros?.obraId) params.set('obraId', filtros.obraId)
  if (filtros?.pagada !== undefined) params.set('pagada', String(filtros.pagada))

  const query = params.toString()
  const url = `/api/informes/certificaciones${query ? `?${query}` : ''}`

  return useQuery({
    queryKey: ['informe-certificaciones', filtros?.obraId ?? '', filtros?.pagada ?? ''],
    queryFn: async (): Promise<InformeCertificacionesData> => {
      const res = await fetch(rutaInterna(url))
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar informe')
      }
      return res.json()
    },
    staleTime: 5 * 60 * 1000,
  })
}

// ===================================================================
// Informe de Factor Calculado (solo Dueño)
// ===================================================================

export interface CertFactorItem {
  id: string
  fecha: string
  mes: string
  obraNombre: string
  objetoNombre: string
  constructorNombre: string
  numeroFactura: string | null
  valorCertificado: number
  descuentoMateriales: number
  totalFactura: number
  factor: number
  factorOrigen: 'global' | 'constructor'
  valorCalculado: number
}

export interface ConstructorFactorGroup {
  constructorNombre: string
  cantidadCertificaciones: number
  totalFacturado: number
  totalCalculado: number
  factor: number | null
  factorOrigen: 'global' | 'constructor' | 'mixto'
  certificaciones: CertFactorItem[]
}

export interface FactorSubtotales {
  cantidad: number
  totalFacturado: number
  totalCalculado: number
  cantidadConstructores: number
}

export interface FactorSeccionData {
  certificaciones: CertFactorItem[]
  porConstructor: ConstructorFactorGroup[]
  totales: FactorSubtotales
}

export interface InformeFactorCalculadoData {
  ejercicio: { id: string; anio: number | null }
  factorGlobal: number | null
  // Sección de pendientes de pago
  pendientes: FactorSeccionData
  // Sección de pagadas
  pagadas: FactorSeccionData
  // Totales combinados
  totales: {
    cantidadCertificaciones: number
    cantidadConstructores: number
    totalGeneralFacturado: number
    totalGeneralCalculado: number
    totalPendienteCalculado: number
    totalPagadoCalculado: number
  }
  resumenFactores: {
    global: number | null
    constructoresPersonalizados: Array<{ nombre: string; factor: number }>
  }
}

export function useInformeFactorCalculado(rol?: string) {
  return useQuery({
    queryKey: ['informe-factor-calculado'],
    queryFn: async (): Promise<InformeFactorCalculadoData> => {
      const res = await fetch(rutaInterna('/api/informes/factor-calculado'), { cache: 'no-store' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar informe')
      }
      return res.json()
    },
    enabled: rol === 'DUEÑO',
    staleTime: 5 * 60 * 1000,
  })
}

// ===================================================================
// INFORME COMPARATIVO MULTI-EJERCICIO
// ===================================================================

export interface InformeComparativoData {
  ejercicioA: { id: string; anio: number; nombre: string }
  ejercicioB: { id: string; anio: number; nombre: string }
  metricasA: {
    totalObras: number
    totalObjetos: number
    valorContratado: number
    totalCertificado: number
    pendienteFacturar: number
  }
  metricasB: {
    totalObras: number
    totalObjetos: number
    valorContratado: number
    totalCertificado: number
    pendienteFacturar: number
  }
  variaciones: {
    totalObras: { absoluta: number; porcentual: number }
    totalObjetos: { absoluta: number; porcentual: number }
    valorContratado: { absoluta: number; porcentual: number }
    totalCertificado: { absoluta: number; porcentual: number }
    pendienteFacturar: { absoluta: number; porcentual: number }
  }
  topObrasCrecimiento: Array<{
    obraId: string
    nombre: string
    valorA: number
    valorB: number
    variacionAbsoluta: number
    variacionPorcentual: number
  }>
}

export function useInformeComparativo(
  ejercicioAId?: string,
  ejercicioBId?: string,
) {
  return useQuery({
    queryKey: ['informe-comparativo', ejercicioAId, ejercicioBId],
    queryFn: async (): Promise<InformeComparativoData> => {
      const params = new URLSearchParams()
      if (ejercicioAId) params.set('ejercicioA', ejercicioAId)
      if (ejercicioBId) params.set('ejercicioB', ejercicioBId)
      const res = await fetch(rutaInterna(`/api/informes/comparativo?${params}`))
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar informe comparativo')
      }
      return res.json()
    },
    staleTime: 5 * 60 * 1000,
  })
}

// ===================================================================
// INFORME CARTAS LÍMITES VS ÁREAS EJECUCIÓN
// ===================================================================

export type SemaforoEspecialidad = 'verde' | 'amarillo' | 'rojo' | 'gris'

export interface EspecialidadComparada {
  especialidad: string
  limite: number
  ejecutado: number
  pendiente: number
  porcentajeEjecucion: number
  semaforo: SemaforoEspecialidad
  cantidadItems: number
  tiposTrabajo: string[]
}

export interface CartasVsAreasData {
  especialidades: EspecialidadComparada[]
  total: {
    limite: number
    ejecutado: number
    pendiente: number
    porcentajeEjecucion: number
    semaforo: SemaforoEspecialidad
  }
}

export function useInformeCartasVsAreas(objetoObraId: string | null) {
  return useQuery({
    queryKey: ['informe-cartas-vs-areas', objetoObraId],
    queryFn: async (): Promise<CartasVsAreasData> => {
      const res = await fetch(
        rutaInterna(`/api/informes/cartas-vs-areas?objetoObraId=${objetoObraId}`),
      )
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar informe cartas vs áreas')
      }
      return res.json()
    },
    enabled: !!objetoObraId,
    staleTime: 30 * 1000,
  })
}
