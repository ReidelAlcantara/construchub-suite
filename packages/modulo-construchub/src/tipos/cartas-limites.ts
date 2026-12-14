// ===================================================================
// TIPOS DTO — contrato serializable entre la API y el módulo
// ===================================================================
// Extraídos de apps/construchub/src/data/repositories (F-D.5(b)): el
// módulo de presentación los consume; los repos de SERVIDOR de la app
// los importan de aquí — el contrato vive con quien lo usa en cliente.
// ===================================================================

export type EspecialidadCartaLimite =
  | 'ARQUITECTURA'
  | 'ESTRUCTURAL'
  | 'ELECTRICA'
  | 'HIDROSANITARIA'
  | 'CLIMATIZACION'
  | 'VENTILACION'
  | 'COMUNICACIONES'
  | 'GAS'
  | 'URBANISMO'
  | 'ESPECIAL'

export interface CartaLimiteItemDTO {
  id: string
  codigo: string
  descripcion: string
  unidad: string
  cantidad: number
  precioUnit: number
  valorTotal: number
  orden: number
  observaciones: string | null
}

export interface CartaLimiteDTO {
  id: string
  objetoObraId: string
  especialidad: EspecialidadCartaLimite
  codigo: string
  titulo: string
  normaReferencia: string
  valorTotal: number | null
  moneda: string
  fechaEmision: string | null
  elaboradoPor: string | null
  aprobadoPor: string | null
  estado: string
  observaciones: string | null
  ejercicioId: string
  usuarioId: string
  createdAt: string
  updatedAt: string
  items: CartaLimiteItemDTO[]
  valorTotalCalculado: number
}
