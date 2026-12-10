/**
 * Tipos del dominio PRECONS III.
 * Reflejan la jerarquía oficial: Sobre Grupo (2 díg.) → Grupo (3) → Sub Grupo (4) → Renglón (5-7).
 * Los campos de costo son los del listado oficial: total, sinMat (MO+EQ), mat, mo, eq y peso.
 */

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
  unidad: string | null; // unidad de medida (m2, m3, u, ml, ...)
  subGrupoId: string;
  total: number | null; // Costo Directo Total
  sinMat: number | null; // Costo sin materiales (MO + EQ)
  mat: number | null; // Materiales (C.M)
  mo: number | null; // Mano de Obra (C.H)
  eq: number | null; // Equipo (C.E)
  peso: number | null; // Peso en kg
}

/** Paquete completo de la base PRECONS III (formato del seed en /public/data). */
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

/** Renglón enriquecido con la ruta jerárquica completa (para resultados de búsqueda y ficha). */
export interface RenglonConRuta extends Renglon {
  sobreGrupo: SobreGrupo;
  grupo: Grupo;
  subGrupo: SubGrupo;
}

/** Estado de sincronización de la base local. */
export type EstadoBase = "cargando" | "lista" | "error";
