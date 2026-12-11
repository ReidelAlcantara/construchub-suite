/**
 * Motor de la COLA TRANSACCIONAL (push) — F-C.2 (modo 2).
 *
 * Generalización del push de Control de Obra (src/sync/engine.ts, maduro
 * en producción): la escritura local encola ops idempotentes; cuando hay
 * red, un push por lotes las aplica en el servidor.
 *
 * Reglas de producción que este motor conserva:
 *   - Ops trabadas en 'syncing' (app cerrada a mitad de push) se
 *     recuperan a pending: sin esto quedan invisibles para siempre.
 *   - Ops muertas (attempts agotados) se purgan antes de nada: nunca se
 *     reenvían ni cuentan como pendientes (bug del «N pendientes» eterno).
 *   - Lote acotado (200 por defecto) y orden por jerarquía FK
 *     (ordenarOps): deletes hijos→padres, luego upserts padres→hijos.
 *   - Resultados por opId: applied/skipped → fuera de la cola; error →
 *     failed con attempts+1 y el detalle (reintentable hasta el máximo).
 *   - Red caída a mitad de envío: todo el lote vuelve a pending — nada
 *     se pierde, nada se aplica a medias.
 */

import type { ResultadoOp, SyncOpBase } from "./tipos";
import { ordenarOps } from "./orden";

/** Máximo de intentos por op; agotados, se purgan de la cola. */
export const MAX_INTENTOS = 5;
/** Tamaño máximo del lote por push (200, como en producción). */
export const LIMITE_LOTE = 200;

/**
 * Almacén de la cola — lo inyecta la app (Dexie en Control de Obra).
 * Todas las mutaciones son responsabilidad del puerto: el motor decide.
 */
export interface PuertoCola<Op extends SyncOpBase = SyncOpBase> {
  /** Ops quedadas en 'syncing' (app cerrada a mitad de un push). */
  trabadas(): Promise<Op[]>;
  /** Devuelve las ops a 'pending' (recuperación y red caída). */
  reencolar(ops: Op[]): Promise<void>;
  /** Lote reintentable: pending|failed con attempts < max, hasta limite. */
  pendientes(limite: number): Promise<Op[]>;
  /** Marca las ops como 'syncing' antes de enviar. */
  marcarSincronizando(ops: Op[]): Promise<void>;
  /** Saca de la cola las aplicadas/omitidas. */
  borrar(opIds: string[]): Promise<void>;
  /** Persiste las ops fallidas (el motor ya puso status/attempts/lastError). */
  marcarFallidas(ops: Op[]): Promise<void>;
  /** Purga las muertas (attempts ≥ maxIntentos) y devuelve cuántas eran. */
  purgarMuertas(maxIntentos: number): Promise<number>;
}

/** Transporte de push — la app inyecta fetch (con su cabecera de servicio). */
export interface PuertoPush<Op extends SyncOpBase = SyncOpBase> {
  enviar(ops: Op[]): Promise<{ resultados: ResultadoOp[] }>;
}

/** Balance de un push, para la UI y los tests. */
export interface ResultadoPush {
  enviadas: number;
  aplicadas: number;
  omitidas: number;
  fallidas: number;
  error?: string;
}

/**
 * Envía la cola pendiente al servidor en un lote. Nunca lanza: la red
 * caída se reporta en el balance (todas las ops quedan reintentables).
 */
export async function pushCola<Op extends SyncOpBase>(
  cola: PuertoCola<Op>,
  push: PuertoPush<Op>,
  opciones: { limite?: number; maxIntentos?: number; rango?: Record<string, number> } = {},
): Promise<ResultadoPush> {
  const maxIntentos = opciones.maxIntentos ?? MAX_INTENTOS;

  // 1. Recuperar trabadas: sin esto quedan invisibles para siempre.
  const trabadas = await cola.trabadas();
  if (trabadas.length) await cola.reencolar(trabadas);

  // 2. Purgar muertas: nunca se reenvían ni cuentan como pendientes.
  await cola.purgarMuertas(maxIntentos);

  // 3. Lote reintentable, ordenado por jerarquía FK.
  const ops = await cola.pendientes(opciones.limite ?? LIMITE_LOTE);
  if (!ops.length) {
    return { enviadas: 0, aplicadas: 0, omitidas: 0, fallidas: 0 };
  }
  const ordenadas = ordenarOps(ops, opciones.rango);
  await cola.marcarSincronizando(ordenadas);

  try {
    const { resultados } = await push.enviar(ordenadas);

    // 4. Aplicar resultados por opId (idempotencia).
    const salen: string[] = [];
    const fallidas: Op[] = [];
    let aplicadas = 0;
    let omitidas = 0;
    for (const r of resultados) {
      const op = ordenadas.find((o) => o.opId === r.opId);
      if (!op) continue; // resultado sin op correspondiente: ignorar
      if (r.status === "applied" || r.status === "skipped") {
        salen.push(r.opId);
        if (r.status === "applied") aplicadas++;
        else omitidas++;
      } else {
        fallidas.push({ ...op, status: "failed", attempts: op.attempts + 1, lastError: r.detail });
      }
    }
    if (salen.length) await cola.borrar(salen);
    if (fallidas.length) await cola.marcarFallidas(fallidas);
    return { enviadas: ordenadas.length, aplicadas, omitidas, fallidas: fallidas.length };
  } catch (e) {
    // 5. Red caída: todo el lote a pending — nada perdido, nada a medias.
    await cola.reencolar(ordenadas);
    const mensaje = e instanceof Error ? e.message : String(e);
    return {
      enviadas: ordenadas.length,
      aplicadas: 0,
      omitidas: 0,
      fallidas: ordenadas.length,
      error: mensaje,
    };
  }
}

/**
 * Cuenta las ops reintentables de la cola (pending|failed con intentos
 * no agotados), para el badge de pendientes de la UI.
 */
export async function contarPendientes<Op extends SyncOpBase>(
  cola: { pendientes(limite: number): Promise<Op[]> },
  maxIntentos: number = MAX_INTENTOS,
  limite: number = Number.POSITIVE_INFINITY,
): Promise<number> {
  const ops = await cola.pendientes(limite);
  return ops.filter((o) => o.attempts < maxIntentos).length;
}
