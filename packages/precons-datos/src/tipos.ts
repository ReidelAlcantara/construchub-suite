/**
 * Tipos canónicos del dominio PRECONS III — F-C.1.
 *
 * Reflejan la jerarquía oficial: Sobre Grupo (2 díg.) → Grupo (3) →
 * Sub Grupo (4) → Renglón (5-7). Los nombres de campo son EXACTAMENTE los
 * de las tres representaciones que ya existen (el JSON empaquetado de
 * public/data, la BD IndexedDB del cliente y la respuesta de /api/sync):
 * el paquete no traduce nada.
 *
 * Dos familias:
 *   1. Jerarquía pura (SobreGrupo, Grupo…): la que viaja al cliente.
 *   2. Versionada (*Versionado): la del servidor (Prisma) — cada fila
 *      sabe en qué versionBase cambió y si sigue vigente (tombstone:
 *      activo=false significa «dado de baja»; nunca se borra la fila).
 */

// ───────────────────────────────────────────────────────────────────
// 1. Jerarquía pura (formato cliente / empaquetado / diff)
// ───────────────────────────────────────────────────────────────────

/** Sobre Grupo: gran especialidad de obra (ej. 01 Movimiento de tierra). */
export interface SobreGrupo {
  codigo: string; // 2 dígitos
  descripcion: string;
}

/** Grupo: subdivisión del Sobre Grupo (ej. 011 Trabajos preliminares). */
export interface Grupo {
  codigo: string; // 3 dígitos, hereda el prefijo del Sobre Grupo
  descripcion: string;
  sobreGrupoId: string;
}

/** Sub Grupo: subdivisión del Grupo (ej. 0111 Chapea). */
export interface SubGrupo {
  codigo: string; // 4 dígitos, hereda el prefijo del Grupo
  descripcion: string;
  grupoId: string;
}

/** Renglón constructivo con costos por componente (en CUP). */
export interface Renglon {
  codigo: string; // 5-7 dígitos, hereda el prefijo del Sub Grupo
  descripcion: string;
  unidad: string | null; // unidad de medida (m2, m3, u, ml, 100 m…)
  subGrupoId: string;
  total: number | null; // Costo Directo Total
  sinMat: number | null; // Costo sin materiales (MO + EQ)
  mat: number | null; // Materiales (C.M)
  mo: number | null; // Mano de Obra (C.H)
  eq: number | null; // Equipo (C.E)
  peso: number | null; // Peso en kg
}

/** Renglón enriquecido con su ruta jerárquica completa. */
export interface RenglonConRuta extends Renglon {
  sobreGrupo: SobreGrupo;
  grupo: Grupo;
  subGrupo: SubGrupo;
}

/** Resultado de búsqueda: renglón + ruta + título compacto de la ruta. */
export interface ResultadoBusqueda extends RenglonConRuta {
  tituloRuta: string;
}

/**
 * Paquete completo de la base (formato del seed empaquetado en
 * public/data/precons.json). Todas las filas están VIGENTES: la versión
 * vive en meta.versionBase y las bajas históricas no se incluyen.
 */
export interface BasePrecons {
  meta: {
    versionBase: number;
    fecha: string;
    fuente: string;
    secciones: string[];
  };
  sobreGrupos: SobreGrupo[];
  grupos: Grupo[];
  subGrupos: SubGrupo[];
  renglones: Renglon[];
}

// ───────────────────────────────────────────────────────────────────
// 2. Jerarquía versionada (formato servidor / Prisma)
// ───────────────────────────────────────────────────────────────────

/** Semántica común: versión del último cambio + tombstone de vigencia. */
export interface VestigioVersion {
  /** Versión de la base en la que la fila cambió por última vez. */
  versionBase: number;
  /** false = dado de baja (tombstone): la fila existe para historia y
   *  para que los clientes con versiones viejas se enteren del retiro. */
  activo: boolean;
}

export interface SobreGrupoVersionado extends SobreGrupo, VestigioVersion {}
export interface GrupoVersionado extends Grupo, VestigioVersion {}
export interface SubGrupoVersionado extends SubGrupo, VestigioVersion {}
export interface RenglonVersionado extends Renglon, VestigioVersion {}

/** Registro de una versión publicada de la base (tabla VersionBase). */
export interface VersionBaseFila {
  version: number;
  fecha: string | Date;
  descripcion?: string;
  sha256?: string;
}

/**
 * Base completa en su formato de servidor: filas versionadas + la
 * versión vigente. Es la entrada de `difDesde` (la misma semántica que
 * sirve /api/sync).
 */
export interface BasePreconsVersionada {
  version: VersionBaseFila;
  sobreGrupos: SobreGrupoVersionado[];
  grupos: GrupoVersionado[];
  subGrupos: SubGrupoVersionado[];
  renglones: RenglonVersionado[];
}

// ───────────────────────────────────────────────────────────────────
// 3. Contratos de sincronización (la FORMA de los datos, no el motor)
// ───────────────────────────────────────────────────────────────────

/** Diff que devuelve /api/sync (mismos nombres de campos que la base local). */
export interface DifSync {
  versionBase: number;
  fecha: string;
  upserts: {
    sobreGrupos: SobreGrupo[];
    grupos: Grupo[];
    subGrupos: SubGrupo[];
    renglones: Renglon[];
  };
  borrados: {
    sobreGrupos: string[];
    grupos: string[];
    subGrupos: string[];
    renglones: string[];
  };
}

/** Metadatos de la versión vigente (GET /api/meta). */
export interface MetaServidor {
  versionBase: number;
  fecha: string;
  sha256: string;
  secciones: number;
  renglones: number;
}
