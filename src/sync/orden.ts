/**
 * Orden de envío de la cola de sincronización por jerarquía FK.
 * El servidor (api/sync/push.ts) ordena igual — doble defensa.
 *
 * - DELETE: hijos antes que padres (lineaCert → certificación → partidas/
 *   suplementos/normativa → obra), para que el borrado nunca deje huérfanos.
 * - UPSERT: padres antes que hijos, para que ninguna fila llegue sin su padre.
 * - A igual jerarquía, orden de encolado (queuedAt).
 */
export const FK_RANK: Record<string, number> = {
  obra: 0,
  configItem: 0,
  partida: 1,
  suplemento: 1,
  conceptoNormativo: 1,
  certificacion: 2,
  lineaCert: 3,
}

export function ordenarOps<T extends { entity: string; action: string; queuedAt: number }>(ops: T[]): T[] {
  const rank = (o: T) => FK_RANK[o.entity] ?? 9
  const deletes = ops
    .filter((o) => o.action === 'delete')
    .sort((a, b) => rank(b) - rank(a) || a.queuedAt - b.queuedAt)
  const upserts = ops
    .filter((o) => o.action !== 'delete')
    .sort((a, b) => rank(a) - rank(b) || a.queuedAt - b.queuedAt)
  return [...deletes, ...upserts]
}
