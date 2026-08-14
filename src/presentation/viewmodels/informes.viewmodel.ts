// ===================================================================
// VIEWMODEL: Informes
// ===================================================================
// Hook para obtener el informe completo de un objeto de obra.
// ===================================================================

'use client'

import { useQuery } from '@tanstack/react-query'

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
  }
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
  return useQuery({
    queryKey: ['informe-objeto', objetoId],
    queryFn: async (): Promise<InformeObjetoData> => {
      if (!objetoId) throw new Error('objetoId requerido')
      const res = await fetch(`/api/informes/objeto/${objetoId}`, { cache: 'no-store' })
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
