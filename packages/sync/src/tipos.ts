/**
 * Tipos compartidos del motor de sincronización — F-C.2.
 *
 * Dos modos, un solo paquete (ambos ya probados en producción; el paquete
 * los generaliza):
 *
 *   1. CATÁLOGO (diff-pull, patrón de PreconsNav): datos de solo-lectura
 *      versionados por `versionBase`; el cliente pregunta por los cambios
 *      posteriores a su versión local y los aplica en una transacción.
 *      Nunca empuja nada.
 *
 *   2. TRANSACCIONAL (cola LWW, patrón de Control de Obra): toda escritura
 *      local encola una op con idempotencia; cuando hay red, un push por
 *      lotes las aplica en el servidor y un pull trae los cambios de otros
 *      dispositivos fusionando por `rev` (last-write-wins).
 *
 * Ambos motores son puros respecto al almacenamiento y al transporte: las
 * apps inyectan puertos (interfaces de este paquete) y el motor decide.
 */

/** Estado de una op en la cola transaccional. */
export type EstadoOp = "pending" | "syncing" | "failed";

/**
 * Operación de la cola transaccional — la forma exacta de la SyncOp de
 * Control de Obra. `opId` es la clave de idempotencia: el servidor ya la
 * aplicó si la vuelve a ver (reintentos seguros).
 */
export interface SyncOpBase<Entidad extends string = string> {
  opId: string;
  entity: Entidad;
  entityId: string;
  action: "upsert" | "delete";
  /** Payload completo de la entidad (para upsert). */
  data: unknown;
  /** Marca de tiempo local de creación de la operación. */
  queuedAt: number;
  status: EstadoOp;
  attempts: number;
  lastError?: string;
}

/**
 * Resultado por op que devuelve el servidor de push — el contrato ALAMBRE
 * de Control de Obra (api/sync/push.ts), sin traducir: el adaptador de la
 * app pasa la respuesta tal cual.
 */
export interface ResultadoOp {
  opId: string;
  status: "applied" | "skipped" | "error";
  detail?: string;
}
