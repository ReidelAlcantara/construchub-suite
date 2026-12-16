// ===================================================================
// VIEWMODEL: Escenario de precios what-if por VersionBase (F-E.5 · FD-11)
// ===================================================================
// «Recálculo de presupuestos a precios de otra VersionBase para
// simular suplementos y reajustes (what-if)»: /api/obras/:id/
// escenario-precios recalcula las partidas del inversionista contra
// los precios oficiales VIGENTES — cálculo EFÍMERO, nada se persiste.
// ===================================================================
'use client'

import { useQuery } from '@tanstack/react-query'
import { rutaInterna } from '../../rutas'
import { fdHabilitado } from '../../flags'

export interface FilaEscenario {
  codigo: string
  descripcion: string
  um: string
  cantidad: number
  precioOriginal: number
  precioOficial: number
  delta: number
  importeOriginal: number
  importeNuevo: number
  deltaImporte: number
  versionBasePrecio: number
}

export interface EscenarioPreciosData {
  obraId: string
  nombre: string
  fd: string
  versionVigente: number | null
  versiones: { version: number; fecha: string; descripcion: string }[]
  objetos: {
    objetoId: string
    nombre: string
    numeroContrato: string
    contratadoCup: number
    recalculadoCup: number
    filas: FilaEscenario[]
  }[]
  resumen: {
    totalOriginalCup: number
    totalNuevoCup: number
    deltaCup: number
    deltaPct: number
    partidasAfectadas: number
    partidasSinOficial: number
  }
}

export function useEscenarioPrecios(obraId: string) {
  return useQuery<EscenarioPreciosData>({
    queryKey: ['escenario-precios', obraId],
    queryFn: async () => {
      const res = await fetch(rutaInterna(`/api/obras/${obraId}/escenario-precios`), {
        credentials: 'include',
      })
      if (!res.ok) throw new Error(`No se pudo calcular el escenario (${res.status})`)
      return res.json() as Promise<EscenarioPreciosData>
    },
    enabled: fdHabilitado('FD-11') && !!obraId,
    staleTime: 60_000,
  })
}
