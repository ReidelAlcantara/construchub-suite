/**
 * Búsqueda global de renglones (offline): código exacto/prefijo y texto en la
 * descripción.
 *
 * F-C.5: la SEMÁNTICA de búsqueda (numérica por prefijo o dentro de la
 * descripción, texto con todas las palabras, ruta jerárquica completa,
 * orden natural por código) vive en @suite/precons-datos
 * (buscarRenglones) desde F-C.1. Aquí queda lo específico de la app:
 * cargar la base desde IndexedDB (Dexie) y mantener la caché del
 * índice por sesión — invalidada tras sincronizar.
 *
 * El índice se construye SIN la validación estricta de cargarBase del
 * paquete: la base local ya pasó por el seed validado y por diffs
 * coherentes; si aún así un renglón quedara huérfano, se salta en los
 * resultados (comportamiento histórico) en lugar de tumbar la búsqueda.
 */
import {
  buscarRenglones,
  normalizar,
  type BasePreconsIndexada,
  type ResultadoBusqueda,
} from "@suite/precons-datos";
import type { Grupo, SobreGrupo, SubGrupo } from "./tipos";
import { db } from "./db";

export { normalizar };
export type { ResultadoBusqueda };

/** Índice de la base local, cargado una vez por sesión de búsqueda. */
let cacheBase: BasePreconsIndexada | null = null;

/** Hijos directos de cada código, ordenados por código (como cargarBase). */
function indexarHijos<T extends { codigo: string }>(
  filas: T[],
  clave: (fila: T) => string,
): Map<string, T[]> {
  const indice = new Map<string, T[]>();
  for (const fila of filas) {
    const lista = indice.get(clave(fila)) ?? [];
    lista.push(fila);
    indice.set(clave(fila), lista);
  }
  for (const lista of indice.values()) {
    lista.sort((a, b) => a.codigo.localeCompare(b.codigo));
  }
  return indice;
}

/** Carga (una vez) el índice de la base local desde IndexedDB. */
async function baseIndexada(): Promise<BasePreconsIndexada> {
  if (cacheBase) return cacheBase;
  const [sobreGrupos, grupos, subGrupos, renglones] = await Promise.all([
    db.sobreGrupos.toArray(),
    db.grupos.toArray(),
    db.subGrupos.toArray(),
    db.renglones.toArray(),
  ]);
  cacheBase = {
    meta: { versionBase: 0, fecha: "", fuente: "", secciones: [] },
    sobreGrupos: new Map(sobreGrupos.map((s: SobreGrupo) => [s.codigo, s])),
    grupos: new Map(grupos.map((g: Grupo) => [g.codigo, g])),
    subGrupos: new Map(subGrupos.map((s: SubGrupo) => [s.codigo, s])),
    renglones: new Map(renglones.map((r) => [r.codigo, r])),
    gruposDe: indexarHijos(grupos, (g) => g.sobreGrupoId),
    subGruposDe: indexarHijos(subGrupos, (s) => s.grupoId),
    renglonesDe: indexarHijos(renglones, (r) => r.subGrupoId),
  };
  return cacheBase;
}

/** Invalida la caché de búsqueda (tras sincronizar la base). */
export function invalidarCacheBusqueda() {
  cacheBase = null;
}

/**
 * Busca renglones por código (exacto o prefijo) y/o texto de descripción.
 * Devuelve hasta `limite` resultados ordenados por código.
 */
export async function buscar(
  consulta: string,
  limite = 60,
): Promise<ResultadoBusqueda[]> {
  return buscarRenglones(await baseIndexada(), consulta, { limite });
}
