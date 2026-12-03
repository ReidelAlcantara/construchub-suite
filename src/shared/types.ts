/**
 * ============================================================================
 * CONTROL DE OBRA CUBA — Modelo de dominio compartido (cliente + servidor)
 * ============================================================================
 * Núcleo del negocio: un INVERSIONISTA controla OBRAS contratadas con
 * constructoras según las normativas PRECONS III (Cuba).
 *
 * Cadena de documentos:
 *   1. PRESUPUESTO DE CONTRATO   (importado una vez)  → partidas contratadas
 *   2. SUPLEMENTOS               (0..N, importados)   → partidas adicionales
 *   3. CERTIFICACIONES           (0..N, importadas)   → descuentos de saldo
 *
 * Cada partida (renglón constructivo RC o unidad de obra UO) tiene un volumen
 * contratado; las certificaciones van acumulando "certificado a la fecha" y el
 * sistema calcula el SALDO POR CERTIFICAR y detecta EXCESOS.
 * ============================================================================
 */

/* ------------------------------------------------------------------ */
/* Identificadores y primitivas                                        */
/* ------------------------------------------------------------------ */

export type UUID = string
/** ISO-8601 con zona, p.ej. 2026-12-03T14:00:00.000Z */
export type ISODate = string
/** Moneda única del sistema PRECONS III: peso cubano (CUP) */
export type Currency = 'CUP'

/* ------------------------------------------------------------------ */
/* Obra                                                                */
/* ------------------------------------------------------------------ */

export interface Obra {
  id: UUID
  /** Nombre comercial, p.ej. "Hotel Colony" */
  nombre: string
  /** Código de obra PRECONS, p.ej. "02603" (opcional, ayuda a validar imports) */
  codigoObra?: string
  /** Entidad constructora contratada, p.ej. "Mipyme Los Velazquez" */
  constructor: string
  /** Número de contrato estatal, p.ej. "CT-2026-014" */
  numeroContrato: string
  /** Objeto de obra / descripción larga */
  objetoObra?: string
  /** Ubicación (municipio, provincia) */
  ubicacion?: string
  /** Inversionista (dueño de la app) — para multi-inversor futuro */
  inversionista?: string
  fechaContrato?: ISODate
  /** Presupuesto total (contrato + suplementos) — calculado, se persiste como caché */
  montoContratoCUP: number
  montoSuplementosCUP: number
  createdAt: ISODate
  updatedAt: ISODate
  /** Versionado para sincronización (LWW: last-write-wins) */
  rev: number
  deleted: 0 | 1
}

/* ------------------------------------------------------------------ */
/* Partidas presupuestadas                                             */
/* ------------------------------------------------------------------ */

/** Origen de una partida: contrato original o un suplemento dado */
export type OrigenPartida =
  | { tipo: 'contrato' }
  | { tipo: 'suplemento'; suplementoId: UUID; numeroSuplemento: number }

export interface Partida {
  id: UUID
  obraId: UUID
  /** Código RC/UO PRECONS III de 6 dígitos, p.ej. "047111" */
  codigo: string
  /** Código de suministro interno (si la fila es un suministro, no certificable) */
  codigoSuministro?: string
  descripcion: string
  um: string
  /** Volumen contratado (contrato) o adicionado (suplemento) */
  cantidad: number
  precioUnitario: number
  /** cantidad × precioUnitario (precalculado para reporting) */
  importe: number
  /** Etapa/especialidad PRECONS, p.ej. "Trabajos preliminares" */
  etapa?: string
  /** Brigada ejecutora, p.ej. "001 MIPYME" */
  brigada?: string
  /** Listado de cantidades del PRECONS (cabecera del bloque) */
  listado?: string
  origen: OrigenPartida
  createdAt: ISODate
  updatedAt: ISODate
  rev: number
  deleted: 0 | 1
}

/* ------------------------------------------------------------------ */
/* Suplementos                                                         */
/* ------------------------------------------------------------------ */

export interface Suplemento {
  id: UUID
  obraId: UUID
  numero: number
  /** Nombre/descripción, p.ej. "Suplemento Fosa" */
  descripcion: string
  fecha?: ISODate
  montoCUP: number
  /** Número de listados de cantidades incluidos en el archivo */
  nListados: number
  createdAt: ISODate
  updatedAt: ISODate
  rev: number
  deleted: 0 | 1
}

/* ------------------------------------------------------------------ */
/* Certificaciones                                                     */
/* ------------------------------------------------------------------ */

export interface Certificacion {
  id: UUID
  obraId: UUID
  /** Número consecutivo de certificación presentada por el constructor */
  numero: number
  /** Periodo que certifica, p.ej. "Noviembre 2026" */
  periodo: string
  fecha?: ISODate
  /** Fecha real de registro en la app (orden de descuento) */
  fechaRegistro: ISODate
  montoCUP: number
  /** Snapshot del análisis de excesos al momento de importar */
  analisis: AnalisisCertificacion
  createdAt: ISODate
  updatedAt: ISODate
  rev: number
  deleted: 0 | 1
}

/** Fila certificada: referencia una partida por código (+etapa opcional) */
export interface LineaCertificacion {
  id: UUID
  certificacionId: UUID
  obraId: UUID
  partidaId: UUID | null
  /** Código RC/UO de la fila certificada (para matching) */
  codigo: string
  descripcion: string
  um: string
  /** Cantidad certificada EN ESTA certificación (acumulada, no incremental) */
  cantidad: number
  precioUnitario: number
  importe: number
  etapa?: string
  createdAt: ISODate
}

/**
 * Análisis de excesos de una certificación contra el presupuesto vigente.
 * Se congela al importar (snapshot) para que informes posteriores no cambien.
 */
export interface AnalisisCertificacion {
  /** Actividades donde certificadoAcumulado (incluida esta cert) > contratado+suplementos */
  excesos: ExcesoPartida[]
  /** Nº de actividades con exceso */
  nActividadesExceso: number
  /** Valor total del exceso (CUP) */
  valorExcesoCUP: number
  /** Valor certificado en esta certificación (CUP) */
  valorCertificadoCUP: number
  /** Nº total de líneas certificadas */
  nLineas: number
  /** Nº de líneas que no matchearon ninguna partida presupuestada */
  nNoEncontradas: number
  /** Detalle de líneas sin match (código + descripción) */
  noEncontradas: { codigo: string; descripcion: string; cantidad: number; importe: number }[]
}

export interface ExcesoPartida {
  codigo: string
  descripcion: string
  um: string
  /** Contratado + suplementos acumulados */
  volumenContratado: number
  /** Acumulado certificado INCLUYENDO esta certificación */
  certificadoAcumulado: number
  /** certificadoAcumulado − volumenContratado */
  excesoCantidad: number
  /** Precio unitario de la partida presupuestada */
  precioUnitario: number
  /** excesoCantidad × precioUnitario */
  valorExcesoCUP: number
  /** Diferencia en valor absoluto del importe total (si el RC tiene suministros y estos también se pasan) */
  partidaId: UUID | null
}

/* ------------------------------------------------------------------ */
/* Cola de sincronización (offline-first)                              */
/* ------------------------------------------------------------------ */

export interface SyncOp {
  /** id único de la operación (uuid) — sirve como idempotency key */
  opId: string
  /** Entidad afectada: 'obra' | 'partida' | 'suplemento' | 'certificacion' | 'lineaCert' */
  entity: 'obra' | 'partida' | 'suplemento' | 'certificacion' | 'lineaCert'
  entityId: UUID
  /** 'upsert' | 'delete' */
  action: 'upsert' | 'delete'
  /** Payload completo de la entidad (para upsert) */
  data: unknown
  /** Marca de tiempo de creación local de la operación */
  queuedAt: number
  /** Estado en la cola */
  status: 'pending' | 'syncing' | 'failed'
  attempts: number
  lastError?: string
}

export interface SyncState {
  id: string // siempre 'global'
  lastPullAt: number | null
  lastPushAt: number | null
  deviceId: string
  deviceName: string
}

/* ------------------------------------------------------------------ */
/* Importación inteligente                                             */
/* ------------------------------------------------------------------ */

/** Tipo de documento que el usuario dice que va a importar */
export type TipoDocumento = 'contrato' | 'suplemento' | 'certificacion'

/** Resultado del análisis de un archivo Excel antes de confirmar import */
export interface ImportPreview {
  tipoDetectado: TipoDocumento
  confianzaDeteccion: number // 0..1
  /** Datos de cabecera detectados */
  cabecera: {
    constructora?: string
    obra?: string
    codigoObra?: string
    listado?: string
    fecha?: string
  }
  suplemento?: { numero: number; descripcion: string }
  certificacion?: { numero: number; periodo: string }
  /** Filas de renglones detectadas (RC/UO certificables) */
  nRenglones: number
  /** Filas de suministros detectadas (anidadas bajo un RC) */
  nSuministros: number
  /** Etapas detectadas */
  etapas: string[]
  /** Totales de control leídos del propio Excel (para validación) */
  totales: { totalGeneral?: number; totalListado?: number; totalBrigada?: number }
  /** Filas que no se pudieron clasificar */
  nIgnoradas: number
  /** Suma de importes de renglones parseados (debe ≈ totalGeneral si el archivo es consistente) */
  sumaImportes: number
  /** Advertencias para el usuario */
  advertencias: string[]
}

/** Resultado completo de una importación confirmada */
export interface ImportResult {
  obraId: UUID
  tipo: TipoDocumento
  suplementoId?: UUID
  certificacionId?: UUID
  nPartidas: number
  nLineas: number
  analisis?: AnalisisCertificacion
}

/* ------------------------------------------------------------------ */
/* Vista de saldo (calculada, no persistida)                           */
/* ------------------------------------------------------------------ */

export interface SaldoPartida {
  partidaId: UUID
  codigo: string
  descripcion: string
  um: string
  etapa?: string
  origen: OrigenPartida
  contratado: number
  certificadoAcumulado: number
  saldoCantidad: number
  importeContratado: number
  importeCertificado: number
  importeSaldo: number
  /** % ejecutado (0..n, puede superar 100) */
  pctEjecutado: number
  excedida: boolean
}

export interface ResumenObra {
  obra: Obra
  presupuestoContratoCUP: number
  presupuestoSuplementosCUP: number
  presupuestoTotalCUP: number
  certificadoAcumuladoCUP: number
  saldoPorCertificarCUP: number
  pctEjecutado: number
  nPartidas: number
  nPartidasExcedidas: number
  nCertificaciones: number
  valorTotalExcesosCUP: number
  ultimaCertificacion?: { numero: number; periodo: string; fecha: ISODate }
}
