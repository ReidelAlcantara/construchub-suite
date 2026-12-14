// ===================================================================
// TIPOS DTO — contrato serializable entre la API y el módulo
// ===================================================================
// Extraídos de apps/construchub/src/data/repositories (F-D.5(b)): el
// módulo de presentación los consume; los repos de SERVIDOR de la app
// los importan de aquí — el contrato vive con quien lo usa en cliente.
// ===================================================================

export interface AreaCantidadDTO {
  id: string
  areaId: string
  tipoTrabajo: string
  unidad: string
  cantidad: number
  especialidad: string | null
  partidaCodigo: string | null
  precioUnit: number | null
  valorTotal: number | null
  observaciones: string | null
  orden: number
  createdAt: string
  updatedAt: string
}

export interface AreaEjecucionDTO {
  id: string
  objetoObraId: string
  padreId: string | null
  nombre: string
  tipo: string // 'AREA' | 'SUBAREA'
  nivel: number
  orden: number
  descripcion: string | null
  ejercicioId: string
  usuarioId: string
  createdAt: string
  updatedAt: string
  hijos: AreaEjecucionDTO[]
  cantidades: AreaCantidadDTO[]
  /** Calculado: suma de valorTotal de cantidades propias + hijos. */
  valorPropio: number
  valorAcumulado: number
}
