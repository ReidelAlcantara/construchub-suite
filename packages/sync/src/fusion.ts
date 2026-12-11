/**
 * Fusión LWW del PULL — F-C.2 (modo 2, lado recepción).
 *
 * Generalización del merge de Control de Obra: los cambios que trae el
 * pull se comparan contra la fila local por `rev` (last-write-wins) y los
 * marcados `deleted` (tombstone) se borran localmente.
 *
 * La decisión es PURA (una fila a la vez); la aplicación — dentro de la
 * transacción del almacén local — es cosa de la app: el motor devuelve
 * las acciones a ejecutar, en orden.
 */

/** Fila fusionable: clave + rev de control + tombstone opcional. */
export interface Fusionable {
  id: string;
  rev: number | string; // llega como string desde Postgres, número en local
  deleted?: number | boolean; // 1/true desde el servidor, ausente en local
}

/** Acción que el almacén local debe ejecutar para una fila entrante. */
export interface AccionMerge<T> {
  accion: "poner" | "borrar";
  fila: T;
}

/**
 * Decisión LWW para UNA fila: borrar si viene marcada como eliminada;
 * poner si no hay local o la entrante tiene rev mayor; ignorar en el
 * resto (la local manda). Compara por Number() — el servidor manda
 * strings y Postgres bigint llega como string.
 */
export function decisionLWW<T extends Fusionable>(
  local: T | undefined,
  entrante: T,
): "poner" | "borrar" | "ignorar" {
  if (entrante.deleted) return "borrar";
  if (!local || Number(entrante.rev) > Number(local.rev)) return "poner";
  return "ignorar";
}

/**
 * Fusiona un lote de cambios entrantes contra el estado local: devuelve
 * SOLO las acciones reales (poner/borrar), en orden de llegada — la app
 * las ejecuta dentro de UNA transacción atómica y cuenta las que aplique.
 */
export function fusionarCambios<T extends Fusionable>(
  entrantes: T[],
  obtenerLocal: (id: string) => T | undefined,
): AccionMerge<T>[] {
  const acciones: AccionMerge<T>[] = [];
  for (const entrante of entrantes) {
    const decision = decisionLWW(obtenerLocal(entrante.id), entrante);
    if (decision === "ignorar") continue;
    acciones.push({ accion: decision, fila: entrante });
  }
  return acciones;
}
