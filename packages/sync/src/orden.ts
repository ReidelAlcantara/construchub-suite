/**
 * Orden de envío de la cola por jerarquía FK — F-C.2.
 *
 * Generalización del orden de Control de Obra (src/sync/orden.ts, ya
 * probado en producción); el servidor (api/sync/push.ts) ordena igual —
 * doble defensa.
 *
 * - DELETE: hijos antes que padres (línea → certificación → partidas/
 *   suplementos/normativa → obra), para que el borrado nunca deje huérfanos.
 * - UPSERT: padres antes que hijos, para que ninguna fila llegue sin su padre.
 * - A igual jerarquía, orden de encolado (queuedAt).
 *
 * Sin esto, el DELETE de una obra puede llegar antes que los upserts de sus
 * partidas y estos fallan por FK para siempre (cola interminable).
 */

/** Jerarquía FK de las entidades de Control de Obra (rango por defecto). */
export const FK_RANK: Record<string, number> = {
  obra: 0,
  configItem: 0,
  partida: 1,
  suplemento: 1,
  conceptoNormativo: 1,
  certificacion: 2,
  lineaCert: 3,
};

/**
 * Ordena las ops para el envío: primero los deletes (hijos → padres),
 * luego los upserts (padres → hijos); a igual rango, por queuedAt.
 *
 * @param ops   Operaciones pendientes, en cualquier orden.
 * @param rango Mapa entidad → rango (0 = raíz). Entidades desconocidas
 *              van al final (rango 9). Inyectable para otras jerarquías.
 */
export function ordenarOps<
  T extends { entity: string; action: string; queuedAt: number },
>(ops: T[], rango: Record<string, number> = FK_RANK): T[] {
  const rank = (o: T) => rango[o.entity] ?? 9;
  const deletes = ops
    .filter((o) => o.action === "delete")
    .sort((a, b) => rank(b) - rank(a) || a.queuedAt - b.queuedAt);
  const upserts = ops
    .filter((o) => o.action !== "delete")
    .sort((a, b) => rank(a) - rank(b) || a.queuedAt - b.queuedAt);
  return [...deletes, ...upserts];
}
