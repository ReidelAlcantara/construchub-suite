/**
 * Consultas de lectura sobre una base indexada — F-C.1.
 *
 * Todo es síncrono y puro: la fuente (JSON empaquetado, IndexedDB del
 * cliente, respuesta de la API) se materializa una vez con cargarBase y
 * desde aquí las apps leen jerarquía, rutas y búsquedas. La búsqueda es
 * el núcleo de la de PreconsNav (src/lib/busqueda.ts), ahora sin Dexie.
 */

import type {
  Grupo,
  Renglon,
  RenglonConRuta,
  ResultadoBusqueda,
  SobreGrupo,
  SubGrupo,
} from "./tipos";
import type { BasePreconsIndexada } from "./base";
import { nivelDeCodigo } from "./codigos";

/** Normaliza texto para buscar: minúsculas, sin tildes ni diéresis. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Cualquier nivel de la jerarquía, identificado por discriminante. */
export type Nodo =
  | { tipo: "sobreGrupo"; sobreGrupo: SobreGrupo }
  | { tipo: "grupo"; grupo: Grupo }
  | { tipo: "subGrupo"; subGrupo: SubGrupo }
  | { tipo: "renglon"; renglon: RenglonConRuta };

/**
 * Busca por código en cualquier nivel (la longitud decide el nivel).
 * Los renglones vuelven enriquecidos con su ruta completa.
 */
export function porCodigo(base: BasePreconsIndexada, codigo: string): Nodo | null {
  const nivel = nivelDeCodigo(codigo);
  if (!nivel) return null;
  if (nivel === "sobreGrupo") {
    const s = base.sobreGrupos.get(codigo);
    return s ? { tipo: "sobreGrupo", sobreGrupo: s } : null;
  }
  if (nivel === "grupo") {
    const g = base.grupos.get(codigo);
    return g ? { tipo: "grupo", grupo: g } : null;
  }
  if (nivel === "subGrupo") {
    const s = base.subGrupos.get(codigo);
    return s ? { tipo: "subGrupo", subGrupo: s } : null;
  }
  const renglon = rutaDeRenglon(base, codigo);
  return renglon ? { tipo: "renglon", renglon } : null;
}

/** Renglón con su ruta completa (Sobre Grupo → Grupo → Sub Grupo). */
export function rutaDeRenglon(base: BasePreconsIndexada, codigo: string): RenglonConRuta | null {
  const r = base.renglones.get(codigo);
  if (!r) return null;
  const subGrupo = base.subGrupos.get(r.subGrupoId);
  const grupo = subGrupo ? base.grupos.get(subGrupo.grupoId) : undefined;
  const sobreGrupo = grupo ? base.sobreGrupos.get(grupo.sobreGrupoId) : undefined;
  // La base está validada (cargarBase): sin ruta completa no hay renglón.
  if (!subGrupo || !grupo || !sobreGrupo) return null;
  return { ...r, subGrupo, grupo, sobreGrupo };
}

/**
 * Hijos directos del código dado (el nivel lo decide la longitud del
 * padre): Sobre Grupo → Grupos, Grupo → Sub Grupos, Sub Grupo →
 * Renglones (con ruta). Vacío si el código no existe o es un renglón.
 */
export function hijosDe(
  base: BasePreconsIndexada,
  codigo: string,
): (SobreGrupo | Grupo | SubGrupo | RenglonConRuta)[] {
  const nivel = nivelDeCodigo(codigo);
  if (!nivel) return [];
  if (nivel === "sobreGrupo") {
    return base.sobreGrupos.has(codigo) ? base.gruposDe.get(codigo) ?? [] : [];
  }
  if (nivel === "grupo") {
    return base.grupos.has(codigo) ? base.subGruposDe.get(codigo) ?? [] : [];
  }
  if (nivel === "subGrupo") {
    if (!base.subGrupos.has(codigo)) return [];
    return (base.renglonesDe.get(codigo) ?? []).map((r) => rutaDeRenglon(base, r.codigo)!);
  }
  return [];
}

/**
 * Búsqueda de renglones por código (exacto o prefijo) y/o texto de la
 * descripción — la semántica de PreconsNav:
 *   - numérica: prefijo de código, o el número dentro de la descripción
 *   - texto: TODAS las palabras deben aparecer (en código o descripción)
 * Orden natural por código (los prefijos agrupan familias), hasta `limite`.
 */
export function buscarRenglones(
  base: BasePreconsIndexada,
  consulta: string,
  opciones: { limite?: number } = {},
): ResultadoBusqueda[] {
  const limite = opciones.limite ?? 60;
  const q = normalizar(consulta.trim());
  if (!q) return [];

  const esNumerica = /^\d+$/.test(q);
  const resultados: ResultadoBusqueda[] = [];

  for (const r of base.renglones.values()) {
    let coincide = false;
    if (esNumerica) {
      coincide = r.codigo.startsWith(q);
      if (!coincide) coincide = normalizar(r.descripcion).includes(q);
    } else {
      const blanco = normalizar(`${r.codigo} ${r.descripcion}`);
      coincide = q.split(/\s+/).every((palabra) => blanco.includes(palabra));
    }
    if (!coincide) continue;

    const ruta = rutaDeRenglon(base, r.codigo);
    if (!ruta) continue; // sin ruta completa no se muestra

    resultados.push({
      ...ruta,
      tituloRuta: `${ruta.sobreGrupo.codigo} · ${ruta.grupo.codigo} · ${ruta.subGrupo.codigo}`,
    });
    if (resultados.length >= limite) break;
  }

  resultados.sort((a, b) => a.codigo.localeCompare(b.codigo));
  return resultados;
}

/** Conteos totales de la base (pantallas de bienvenida/ajustes, FD-4). */
export function contarBase(base: BasePreconsIndexada): {
  sobreGrupos: number;
  grupos: number;
  subGrupos: number;
  renglones: number;
  secciones: number;
} {
  return {
    sobreGrupos: base.sobreGrupos.size,
    grupos: base.grupos.size,
    subGrupos: base.subGrupos.size,
    renglones: base.renglones.size,
    secciones: base.meta.secciones?.length ?? base.sobreGrupos.size,
  };
}

/** Renglones de un Sub Grupo, ya con su ruta (navegación jerárquica). */
export function renglonesDeSubGrupo(
  base: BasePreconsIndexada,
  subGrupoId: string,
): RenglonConRuta[] {
  return (base.renglonesDe.get(subGrupoId) ?? []).map((r) => rutaDeRenglon(base, r.codigo)!);
}

/** Un renglón por código, plano (sin ruta) — la consulta mínima de FD-3. */
export function renglon(base: BasePreconsIndexada, codigo: string): Renglon | null {
  return base.renglones.get(codigo) ?? null;
}
