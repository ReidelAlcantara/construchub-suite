// ===================================================================
// VIEWMODEL: Informes de Ejecución de Inversiones (v1.23.0)
// ===================================================================
// Hooks para listar, elaborar y retirar los informes periódicos del
// estado de la inversión de cada objeto de obra. Los informes son
// registros históricos snapshotados en el servidor al elaborarlos
// (actores + cronograma + redacción).
//
// La mutación de creación respeta la modalidad de conteo de días
// preferida del negocio (?modalidad=) para las estadísticas del
// cronograma que quedan en el snapshot.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ejecutarOEncolar } from '../hooks/ejecutar-o-encolar'
import { useModalidadDias } from '../hooks/use-modalidad-dias'
import { rutaInterna } from '../../rutas'

/** DTO del informe tal como llega del API. */
export interface InformeEjecucionItem {
  id: string
  objetoObraId: string
  ejercicioId: string
  usuarioId: string
  /** Quién elaboró el informe. */
  elaboradoPor: string | null
  /** Fecha de elaboración (ISO string). */
  fecha: string
  // === Snapshot de actores ===
  inversionista: string | null
  operador: string | null
  nombreObjeto: string
  ejecutor: string | null
  // === Snapshot del cronograma de ejecución ===
  cronogramaInicio: string | null
  cronogramaFin: string | null
  cronogramaModalidad: string
  cronogramaDiasTotales: number | null
  cronogramaDiasTranscurridos: number | null
  cronogramaPorcientoReal: number | null
  cronogramaSituacion: string | null
  // === Redacción del informe ===
  estadoInversion: string
  estadoSuministros: string
  afectaciones: string
  createdAt: string
  updatedAt: string
}

/** Input para elaborar un informe (la redacción; el resto lo calcula el servidor). */
export interface CrearInformeEjecucionInput {
  objetoObraId: string
  fecha: string
  estadoInversion: string
  estadoSuministros: string
  afectaciones: string
}

/** Clave de cache de los informes de un objeto. */
const informesKey = (objetoObraId: string) => ['informes-ejecucion', objetoObraId] as const

/**
 * Hook para listar los informes de ejecución de inversiones de un
 * objeto, del más reciente al más antiguo.
 */
export function useInformesEjecucion(objetoObraId: string | null) {
  return useQuery({
    queryKey: informesKey(objetoObraId ?? ''),
    queryFn: async () => {
      if (!objetoObraId) return []
      const res = await fetch(rutaInterna(`/api/informes-ejecucion?objetoObraId=${objetoObraId}`))
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar los informes de ejecución')
      }
      const data = await res.json()
      return data.informes as InformeEjecucionItem[]
    },
    enabled: !!objetoObraId,
  })
}

/**
 * Hook para elaborar un informe nuevo. El servidor construye el
 * snapshot (actores del objeto/obra + cronograma según la modalidad
 * preferida) con los datos vigentes al momento de crearlo.
 */
export function useCrearInformeEjecucion(objetoObraId: string | null) {
  const qc = useQueryClient()
  // Modalidad de conteo preferida: se envía al servidor para que las
  // estadísticas del cronograma del snapshot se cuenten igual que en
  // la pantalla del cronograma.
  const { modalidad } = useModalidadDias()
  return useMutation({
    mutationFn: async (input: CrearInformeEjecucionInput) => {
      const result = await ejecutarOEncolar({
        url: `/api/informes-ejecucion?modalidad=${modalidad}`,
        method: 'POST',
        body: input,
        descripcion: 'Elaborar informe de ejecución de inversiones',
        modulo: 'obras',
      })
      return result.encolada ? null : (result.data as { informe: InformeEjecucionItem }).informe
    },
    onSuccess: () => {
      // La lista del objeto + la Ficha de Objetos (módulo Informes).
      qc.invalidateQueries({ queryKey: informesKey(objetoObraId ?? ''), refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['informe-objeto'], refetchType: 'active' })
    },
  })
}

/**
 * Hook para retirar (soft-delete) un informe elaborado.
 */
export function useEliminarInformeEjecucion(objetoObraId: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await ejecutarOEncolar({
        url: `/api/informes-ejecucion/${id}`,
        method: 'DELETE',
        descripcion: 'Retirar informe de ejecución de inversiones',
        modulo: 'obras',
      })
      return result.encolada ? null : result.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: informesKey(objetoObraId ?? ''), refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['informe-objeto'], refetchType: 'active' })
    },
  })
}
