// ===================================================================
// VIEWMODEL: Control de obra del inversionista (F-E.3 · FD-2)
// ===================================================================
// La pestaña «Presupuesto y Certificaciones» del detalle de obra de
// gestión lee el control presupuestario que el inversionista lleva en
// su módulo: contratado vs certificado, % de ejecución, saldos por
// código RC, alertas al 90 % y tope del concepto 17 — servido por
// /api/obras/:id/control-obra (lectura directa entre módulos sobre la
// base consolidada, matcheados por número de contrato).
// ===================================================================

'use client'

import { useQuery } from '@tanstack/react-query'
import { rutaInterna } from '../../rutas'
import { fdHabilitado } from '../../flags'

/** Una actividad (código RC) con su saldo vivo. */
export interface SaldoControlObra {
  codigo: string
  descripcion: string
  um: string
  etapa: string | null
  contratado: number
  certificadoAcumulado: number
  saldoCantidad: number
  importeContratado: number
  importeCertificado: number
  importeSaldo: number
  pctEjecutado: number
  estado: 'excedida' | 'al-limite' | 'saldo'
}

/** Un objeto de la obra de gestión con su control del inversionista. */
export interface ObjetoControlObra {
  objetoId: string
  nombre: string
  numeroContrato: string
  constructor: string
  vinculada: boolean
  obraInversorId?: string
  contratadoCup?: number
  certificadoCup?: number
  saldos?: SaldoControlObra[]
  alertas?: {
    excedidas: number
    alLimite: number
    pendienteAlLimiteCUP: number
  }
  concepto17?: {
    presupuestoCup: number
    certificadoCup: number
    sobregiroCup: number
  }
}

/** Respuesta completa de /api/obras/:id/control-obra. */
export interface ControlObraData {
  obraId: string
  nombre: string
  fd: string
  umbralAlLimitePct: number
  objetos: ObjetoControlObra[]
  resumen: {
    objetosVinculados: number
    contratadoCup: number
    certificadoCup: number
    excedidas: number
    alLimite: number
  }
}

/** Carga el control presupuestario de la obra (FD-2). */
export function useControlObra(obraId: string) {
  return useQuery<ControlObraData>({
    queryKey: ['control-obra', obraId],
    queryFn: async () => {
      const res = await fetch(rutaInterna(`/api/obras/${obraId}/control-obra`), {
        credentials: 'include',
      })
      if (!res.ok) {
        throw new Error(`No se pudo cargar el control de la obra (${res.status})`)
      }
      return res.json() as Promise<ControlObraData>
    },
    enabled: fdHabilitado('FD-2') && !!obraId,
    staleTime: 60_000,
  })
}
