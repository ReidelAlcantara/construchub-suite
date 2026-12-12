/**
 * Tipos del dominio PRECONS III — F-C.5.
 *
 * Desde esta sesión los tipos viven en @suite/precons-datos (F-C.1) y
 * este módulo es SU re-exportación: la jerarquía oficial (Sobre Grupo 2
 * díg. → Grupo 3 → Sub Grupo 4 → Renglón 5-7) y los campos de costo del
 * listado oficial se definen UNA sola vez para toda la suite. Los
 * componentes siguen importando desde "@/lib/tipos" — nada cambia para
 * ellos.
 *
 * `EstadoBase` es de la APP (estado de UI de la base local), no del
 * dominio, y por eso se queda aquí.
 */
export type {
  SobreGrupo,
  Grupo,
  SubGrupo,
  Renglon,
  BasePrecons,
  RenglonConRuta,
  DifSync,
  MetaServidor,
} from "@suite/precons-datos";

/** Estado de sincronización de la base local (UI de la app). */
export type EstadoBase = "cargando" | "lista" | "error";
