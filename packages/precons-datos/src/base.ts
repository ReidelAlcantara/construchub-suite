/**
 * Carga y validación de una base PRECONS empaquetada — F-C.1.
 *
 * `cargarBase` es la puerta de entrada: valida la estructura completa de
 * un BasePrecons (el formato de public/data/precons.json) y devuelve la
 * base indexada por código con los hijos directos precalculados, lista
 * para las consultas de consulta.ts. Ante cualquier inconsistencia
 * (longitudes de código, prefijos heredados, huérfanos, duplicados)
 * lanza ErrorBasePrecons con la lista de problemas — una base corrupta
 * no se usa a medias.
 */

import type { BasePrecons, Grupo, Renglon, SobreGrupo, SubGrupo } from "./tipos";
import { nivelDeCodigo } from "./codigos";

/** Base validada e indexada: la entrada de todas las consultas. */
export interface BasePreconsIndexada {
  meta: BasePrecons["meta"];
  sobreGrupos: Map<string, SobreGrupo>;
  grupos: Map<string, Grupo>;
  subGrupos: Map<string, SubGrupo>;
  renglones: Map<string, Renglon>;
  /** Hijos directos de cada código, ordenados por código. */
  gruposDe: Map<string, Grupo[]>;
  subGruposDe: Map<string, SubGrupo[]>;
  renglonesDe: Map<string, Renglon[]>;
}

/** Error de estructura de la base: lleva todos los problemas encontrados. */
export class ErrorBasePrecons extends Error {
  readonly problemas: string[];

  constructor(problemas: string[]) {
    super(`Base PRECONS inválida (${problemas.length} problemas):\n- ${problemas.join("\n- ")}`);
    this.name = "ErrorBasePrecons";
    this.problemas = problemas;
  }
}

const LONGITUDES = {
  sobreGrupo: 2,
  grupo: 3,
  subGrupo: 4,
} as const;

/**
 * Valida y indexa una base empaquetada.
 *
 * @param base   La base tal cual viene del JSON (o de donde sea).
 * @param limite Cantidad máxima de problemas a recolectar antes de
 *               lanzar (por defecto 10; el resto se resume en el conteo).
 */
export function cargarBase(base: BasePrecons, limite = 10): BasePreconsIndexada {
  const problemas: string[] = [];
  const anotar = (mensaje: string) => {
    if (problemas.length < limite) problemas.push(mensaje);
  };

  // --- meta ---
  if (!Number.isInteger(base.meta?.versionBase) || base.meta.versionBase < 1) {
    anotar(`meta.versionBase debe ser un entero ≥ 1 (llegó ${base.meta?.versionBase})`);
  }

  // --- colecciones: índices + unicidad + longitud de código ---
  const sobreGrupos = new Map<string, SobreGrupo>();
  const grupos = new Map<string, Grupo>();
  const subGrupos = new Map<string, SubGrupo>();
  const renglones = new Map<string, Renglon>();

  const indexar = <T extends { codigo: string; descripcion: string }>(
    filas: T[],
    indice: Map<string, T>,
    nivel: keyof typeof LONGITUDES | "renglon",
  ) => {
    const largo = nivel === "renglon" ? null : LONGITUDES[nivel];
    for (const fila of filas) {
      if (!fila?.codigo || typeof fila.descripcion !== "string") {
        anotar(`${nivel}: fila sin código o sin descripción`);
        continue;
      }
      if (nivelDeCodigo(fila.codigo) !== nivel) {
        anotar(`${nivel}: «${fila.codigo}» no es un código de ${nivel} válido`);
        continue;
      }
      if (indice.has(fila.codigo)) {
        anotar(`${nivel}: código duplicado «${fila.codigo}»`);
        continue;
      }
      if (largo !== null && fila.codigo.length !== largo) {
        anotar(`${nivel}: «${fila.codigo}» debe tener ${largo} dígitos`);
        continue;
      }
      indice.set(fila.codigo, fila);
    }
  };

  indexar(base.sobreGrupos ?? [], sobreGrupos, "sobreGrupo");
  indexar(base.grupos ?? [], grupos, "grupo");
  indexar(base.subGrupos ?? [], subGrupos, "subGrupo");
  indexar(base.renglones ?? [], renglones, "renglon");

  // --- integridad jerárquica: padre existe + prefijo heredado ---
  for (const g of grupos.values()) {
    if (!sobreGrupos.has(g.sobreGrupoId)) {
      anotar(`grupo «${g.codigo}»: no existe el Sobre Grupo «${g.sobreGrupoId}»`);
    } else if (!g.codigo.startsWith(g.sobreGrupoId)) {
      anotar(`grupo «${g.codigo}»: no hereda el prefijo de «${g.sobreGrupoId}»`);
    }
  }
  for (const s of subGrupos.values()) {
    if (!grupos.has(s.grupoId)) {
      anotar(`subGrupo «${s.codigo}»: no existe el Grupo «${s.grupoId}»`);
    } else if (!s.codigo.startsWith(s.grupoId)) {
      anotar(`subGrupo «${s.codigo}»: no hereda el prefijo de «${s.grupoId}»`);
    }
  }
  for (const r of renglones.values()) {
    if (!subGrupos.has(r.subGrupoId)) {
      anotar(`renglón «${r.codigo}»: no existe el Sub Grupo «${r.subGrupoId}»`);
    } else if (!r.codigo.startsWith(r.subGrupoId)) {
      anotar(`renglón «${r.codigo}»: no hereda el prefijo de «${r.subGrupoId}»`);
    }
  }

  if (problemas.length > 0) {
    if (problemas.length >= limite) {
      problemas.push(`…(detección truncada en ${limite} problemas)`);
    }
    throw new ErrorBasePrecons(problemas);
  }

  // --- hijos directos, ordenados por código ---
  const gruposDe = new Map<string, Grupo[]>();
  for (const g of grupos.values()) {
    const lista = gruposDe.get(g.sobreGrupoId) ?? [];
    lista.push(g);
    gruposDe.set(g.sobreGrupoId, lista);
  }
  const subGruposDe = new Map<string, SubGrupo[]>();
  for (const s of subGrupos.values()) {
    const lista = subGruposDe.get(s.grupoId) ?? [];
    lista.push(s);
    subGruposDe.set(s.grupoId, lista);
  }
  const renglonesDe = new Map<string, Renglon[]>();
  for (const r of renglones.values()) {
    const lista = renglonesDe.get(r.subGrupoId) ?? [];
    lista.push(r);
    renglonesDe.set(r.subGrupoId, lista);
  }
  for (const lista of [gruposDe, subGruposDe, renglonesDe].values()) {
    for (const hijos of lista.values()) hijos.sort((a, b) => a.codigo.localeCompare(b.codigo));
  }

  return {
    meta: base.meta,
    sobreGrupos,
    grupos,
    subGrupos,
    renglones,
    gruposDe,
    subGruposDe,
    renglonesDe,
  };
}
