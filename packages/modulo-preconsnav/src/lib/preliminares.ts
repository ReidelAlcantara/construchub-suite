/**
 * Tipos y carga del paquete de PRELIMINARES (public/data/preliminares.json).
 *
 * Los preliminares son el texto normativo de cada sección del PRECONS III
 * (campo de aplicación, conceptos considerados y forma de medición). Cambian
 * por edición del PRECONS —no por tanda de datos—, así que viajan con el
 * build de la app (paquete estático) y NO por la sincronización por diffs.
 */
import { rutaInterna } from "../rutas"

/** Definición de un concepto del capítulo ("Chapea. - Comprende…"). */
export interface ConceptoPreliminar {
  termino: string;
  definicion: string;
}

/** Capítulo de una sección (≈ grupo de la jerarquía: sección 01, cap. 1 → 011). */
export interface CapituloPreliminar {
  num: string;
  nombre: string;
  /** Forma de medición del capítulo (si la especifica). */
  forma: string | null;
  /** Conceptos con definición ("Término - definición") si el capítulo los trae. */
  conceptos: ConceptoPreliminar[] | null;
  /** Texto continuo cuando el capítulo no estructura sus conceptos. */
  textoConceptos: string | null;
}

/** Preliminares de una sección completa. */
export interface PreliminaresSeccion {
  codigo: string; // "01"…"45"
  titulo: string;
  campo: string; // campo de aplicación
  formaGeneral: string | null; // forma de medición común a la sección
  capitulos: CapituloPreliminar[];
  tablas: string[]; // títulos de las tablas normativas referenciadas
}

/** Paquete completo de preliminares (formato del JSON empaquetado). */
export interface PaquetePreliminares {
  version: number;
  fuente: string;
  secciones: PreliminaresSeccion[];
}

/** Caché de la descarga: el JSON se pide UNA sola vez por sesión. */
let cachePromesa: Promise<PaquetePreliminares> | null = null;

/** Descarga (y memoriza) el paquete de preliminares. */
export function cargarPreliminares(): Promise<PaquetePreliminares> {
  cachePromesa ??= fetch(rutaInterna("/data/preliminares.json")).then((r) => {
    if (!r.ok) throw new Error(`No se pudo leer los preliminares: HTTP ${r.status}`);
    return r.json() as Promise<PaquetePreliminares>;
  });
  return cachePromesa;
}
