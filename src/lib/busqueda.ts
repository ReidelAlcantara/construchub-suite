/**
 * Búsqueda global de renglones (offline): código exacto/prefijo y texto en la descripción.
 * Implementada directamente sobre IndexedDB (Dexie) sin índice externo:
 *  - Consulta por rango de código (prefijo) es indexada.
 *  - La búsqueda textual recorre las descripciones normalizadas (2.058 renglones ≈ instantáneo).
 */
import { db } from "./db";
import type { Grupo, RenglonConRuta, SobreGrupo, SubGrupo } from "./tipos";

/** Normaliza texto para buscar: minúsculas, sin tildes ni diéresis. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Mapa de la jerarquía cargado una vez por sesión de búsqueda. */
let cacheJerarquia: {
  sobreGrupos: Map<string, SobreGrupo>;
  grupos: Map<string, Grupo>;
  subGrupos: Map<string, SubGrupo>;
} | null = null;

/** Carga (una vez) los mapas de la jerarquía para enriquecer resultados con su ruta. */
async function jerarquia() {
  if (cacheJerarquia) return cacheJerarquia;
  const [sobreGrupos, grupos, subGrupos] = await Promise.all([
    db.sobreGrupos.toArray(),
    db.grupos.toArray(),
    db.subGrupos.toArray(),
  ]);
  cacheJerarquia = {
    sobreGrupos: new Map(sobreGrupos.map((s) => [s.codigo, s])),
    grupos: new Map(grupos.map((g) => [g.codigo, g])),
    subGrupos: new Map(subGrupos.map((s) => [s.codigo, s])),
  };
  return cacheJerarquia;
}

/** Invalida la caché de jerarquía (tras sincronizar la base). */
export function invalidarCacheBusqueda() {
  cacheJerarquia = null;
}

export interface ResultadoBusqueda extends RenglonConRuta {
  tituloRuta: string;
}

/**
 * Busca renglones por código (exacto o prefijo) y/o texto de descripción.
 * Devuelve hasta `limite` resultados ordenados por código.
 */
export async function buscar(consulta: string, limite = 60): Promise<ResultadoBusqueda[]> {
  const q = normalizar(consulta.trim());
  if (!q) return [];
  const { sobreGrupos, grupos, subGrupos } = await jerarquia();
  const todos = await db.renglones.toArray();

  const esNumerica = /^\d+$/.test(q);
  const resultados: ResultadoBusqueda[] = [];

  for (const r of todos) {
    let coincide = false;
    if (esNumerica) {
      // Código: exacto o por prefijo (2 → sobregrupo, 23 → grupo, 2301 → subgrupo, 230101 → renglón)
      coincide = r.codigo.startsWith(q);
      // También buscar el número dentro de la descripción (ej. "0.50 X 0.50")
      if (!coincide) coincide = normalizar(r.descripcion).includes(q);
    } else {
      // Texto: todas las palabras deben aparecer en código o descripción
      const blanco = normalizar(`${r.codigo} ${r.descripcion}`);
      coincide = q.split(/\s+/).every((palabra) => blanco.includes(palabra));
    }
    if (!coincide) continue;

    const subGrupo = subGrupos.get(r.subGrupoId);
    const grupo = subGrupo ? grupos.get(subGrupo.grupoId) : undefined;
    const sobreGrupo = grupo ? sobreGrupos.get(grupo.sobreGrupoId) : undefined;
    if (!subGrupo || !grupo || !sobreGrupo) continue; // dato huérfano: no mostrar

    resultados.push({
      ...r,
      subGrupo,
      grupo,
      sobreGrupo,
      tituloRuta: `${sobreGrupo.codigo} · ${grupo.codigo} · ${subGrupo.codigo}`,
    });
    if (resultados.length >= limite) break;
  }

  // Orden natural por código (los prefijos agrupan familias juntas)
  resultados.sort((a, b) => a.codigo.localeCompare(b.codigo));
  return resultados;
}
