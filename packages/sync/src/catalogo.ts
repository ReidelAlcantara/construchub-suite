/**
 * Motor de CATÁLOGOS por diff-pull — F-C.2 (modo 1).
 *
 * Generalización del ciclo de PreconsNav (src/lib/sync.ts, maduro en
 * producción): datos de solo lectura versionados por `versionBase`.
 *
 * Ciclo:
 *   1. GET meta → versión vigente en el servidor (respuesta diminuta).
 *   2. Si el servidor va por delante de la base local → GET diff?desde=N.
 *   3. Validación de la FORMA del diff (defensa contra respuestas
 *      corruptas o inyectadas) y aplicación en el almacén local — la
 *      transacción atómica es responsabilidad del puerto aplicarDif:
 *      un diff a medias nunca corrompe la base local.
 *
 * Nunca lanza: offline es el estado normal de la app, no un error. La
 * semántica de los cinco estados es EXACTAMENTE la del original.
 */

import { esDifValido, type DifSync } from "@suite/precons-datos";

/** Lo que puede pasar en un ciclo — la UI lo muestra tal cual. */
export type ResultadoVerificacion =
  | { estado: "sin-base" } // base local vacía: el seed empaquetado se encarga
  | { estado: "al-dia"; servidor: number } // nada que descargar
  | { estado: "actualizada"; versionBase: number; novedades: number }
  | { estado: "sin-conexion" } // offline u error: silencioso, es lo normal
  | { estado: "invalida" }; // respuesta del servidor corrupta: no se toca nada

/**
 * Puertos que la app inyecta — el motor no conoce fetch ni IndexedDB:
 *
 *   - versionLocal:  la versión instalada (null si vacía; Dexie _meta).
 *   - obtenerMeta:   GET /api/meta → { versionBase }. Errores HTTP deben
 *                    lanzarse (el motor los traduce a sin-conexion).
 *   - obtenerDif:    GET /api/sync?desde=N → JSON crudo (sin validar).
 *   - aplicarDif:    UNA transacción atómica (borrados hijos→padres,
 *                    upserts padres→hijos) + registrar la nueva versión.
 *   - esDifValido:   validador de forma; por defecto, el de precons-datos.
 */
export interface PuertoCatalogo {
  versionLocal(): Promise<number | null>;
  obtenerMeta(): Promise<{ versionBase: number }>;
  obtenerDif(desde: number): Promise<unknown>;
  aplicarDif(dif: DifSync): Promise<void>;
  esDifValido?(dif: unknown): boolean;
}

/** Cuenta las novedades que trae un diff (para el feedback al usuario). */
export function contarNovedades(dif: DifSync): number {
  return (
    dif.upserts.sobreGrupos.length +
    dif.upserts.grupos.length +
    dif.upserts.subGrupos.length +
    dif.upserts.renglones.length +
    dif.borrados.sobreGrupos.length +
    dif.borrados.grupos.length +
    dif.borrados.subGrupos.length +
    dif.borrados.renglones.length
  );
}

/**
 * Ciclo completo: consulta novedades y, si las hay, descarga y aplica.
 * Nunca lanza — los problemas se reportan como estado del resultado.
 */
export async function verificarYAplicar(
  puerto: PuertoCatalogo,
): Promise<ResultadoVerificacion> {
  const local = await puerto.versionLocal().catch(() => null);
  if (local == null) return { estado: "sin-base" };

  try {
    const meta = await puerto.obtenerMeta();
    if (!Number.isInteger(meta.versionBase)) return { estado: "invalida" };
    if (meta.versionBase <= local) {
      return { estado: "al-dia", servidor: meta.versionBase };
    }

    const dif = await puerto.obtenerDif(local);
    const valido = puerto.esDifValido ?? esDifValido;
    if (!valido(dif)) return { estado: "invalida" };

    const difValido = dif as DifSync;
    await puerto.aplicarDif(difValido);
    return {
      estado: "actualizada",
      versionBase: difValido.versionBase,
      novedades: contarNovedades(difValido),
    };
  } catch {
    return { estado: "sin-conexion" };
  }
}
