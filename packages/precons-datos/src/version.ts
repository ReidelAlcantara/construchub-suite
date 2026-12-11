/**
 * Semántica de versionBase y tombstones — F-C.1.
 *
 * La base del servidor es un conjunto de filas versionadas: cada fila
 * sabe en qué versión cambió por última vez (`versionBase`) y si sigue
 * vigente (`activo`; false = dado de baja — la fila NO se borra, para
 * que los clientes con bases viejas se enteren del retiro).
 *
 * `difDesde` computa en puro el diff que hoy sirve /api/sync (PreconsNav):
 *   - upserts: filas ACTIVAS cuyo versionBase > desde (cambiaron desde la
 *     versión que tiene el cliente), sin los campos de versión.
 *   - borrados: códigos de las filas INACTIVAS con versionBase > desde.
 *
 * `esDifValido` es la defensa del cliente ante respuestas corruptas o
 * inyectadas: valida la FORMA antes de tocar la base local (la misma
 * defensa que hoy vive en src/lib/sync.ts de PreconsNav).
 */

import type {
  BasePreconsVersionada,
  DifSync,
  Grupo,
  Renglon,
  SobreGrupo,
  SubGrupo,
  VestigioVersion,
} from "./tipos";

/** Quita los campos de versión: lo que viaja al cliente. */
function sinVersion<T extends VestigioVersion>(fila: T): Omit<T, "versionBase" | "activo"> {
  const { versionBase: _v, activo: _a, ...resto } = fila;
  return resto;
}

/** Cambios activos desde una versión, ordenados por código, sin versión. */
function cambiosActivos<T extends VestigioVersion & { codigo: string }>(
  filas: T[],
  desde: number,
): Omit<T, "versionBase" | "activo">[] {
  return filas
    .filter((f) => f.versionBase > desde && f.activo)
    .sort((a, b) => a.codigo.localeCompare(b.codigo))
    .map(sinVersion);
}

/** Códigos dados de baja (tombstones) con cambios posteriores a `desde`. */
function bajas<T extends VestigioVersion & { codigo: string }>(filas: T[], desde: number): string[] {
  return filas
    .filter((f) => f.versionBase > desde && !f.activo)
    .sort((a, b) => a.codigo.localeCompare(b.codigo))
    .map((f) => f.codigo);
}

/**
 * Diff de la base desde una versión: SOLO lo que cambió después de
 * `desde`. Determinista (orden por código en cada lista).
 */
export function difDesde(base: BasePreconsVersionada, desde: number): DifSync {
  if (!Number.isInteger(desde) || desde < 0) {
    throw new Error(`desde debe ser un entero ≥ 0 (llegó ${desde})`);
  }
  if (!Number.isInteger(base.version?.version) || base.version.version < 1) {
    throw new Error("base.version.version debe ser un entero ≥ 1");
  }

  const fecha =
    base.version.fecha instanceof Date
      ? base.version.fecha.toISOString()
      : new Date(base.version.fecha).toISOString();

  return {
    versionBase: base.version.version,
    fecha,
    upserts: {
      sobreGrupos: cambiosActivos(base.sobreGrupos, desde),
      grupos: cambiosActivos(base.grupos, desde),
      subGrupos: cambiosActivos(base.subGrupos, desde),
      renglones: cambiosActivos(base.renglones, desde),
    },
    borrados: {
      sobreGrupos: bajas(base.sobreGrupos, desde),
      grupos: bajas(base.grupos, desde),
      subGrupos: bajas(base.subGrupos, desde),
      renglones: bajas(base.renglones, desde),
    },
  };
}

/**
 * Valida la FORMA de un diff antes de tocar la base local: tipos
 * correctos y códigos y números presentes. Defensa contra respuestas
 * corruptas o inyectadas (la misma regla del cliente de PreconsNav).
 */
export function esDifValido(dif: unknown): dif is DifSync {
  const d = dif as DifSync;
  if (!d || typeof d !== "object" || Array.isArray(d)) return false;
  if (!Number.isInteger(d.versionBase) || d.versionBase < 1) return false;
  if (typeof d.fecha !== "string") return false;
  const u = d.upserts;
  const b = d.borrados;
  if (!u || !b) return false;
  const esLista = (x: unknown) => Array.isArray(x);
  if (![u.sobreGrupos, u.grupos, u.subGrupos, u.renglones].every(esLista)) return false;
  if (![b.sobreGrupos, b.grupos, b.subGrupos, b.renglones].every(esLista)) return false;
  // Muestreo de integridad: todos los renglones traen código, descripción
  // y subgrupo (lo que el diff después indexa en local).
  for (const r of u.renglones) {
    if (
      !r ||
      typeof r !== "object" ||
      typeof r.codigo !== "string" ||
      !r.descripcion ||
      typeof r.subGrupoId !== "string"
    ) {
      return false;
    }
  }
  return true;
}

/** ¿Está vigente la fila? (tombstone: activo=false → dada de baja) */
export function esVigente<T extends VestigioVersion>(fila: T): boolean {
  return fila.activo;
}

/**
 * Snapshot de las filas VIGENTES (sin campos de versión) — la vista
 * completa de la base que consumirán las apps que no sincronizan.
 */
export function snapshotVigente(base: BasePreconsVersionada): {
  sobreGrupos: SobreGrupo[];
  grupos: Grupo[];
  subGrupos: SubGrupo[];
  renglones: Renglon[];
} {
  return {
    sobreGrupos: cambiosActivos(base.sobreGrupos, 0),
    grupos: cambiosActivos(base.grupos, 0),
    subGrupos: cambiosActivos(base.subGrupos, 0),
    renglones: cambiosActivos(base.renglones, 0),
  };
}
