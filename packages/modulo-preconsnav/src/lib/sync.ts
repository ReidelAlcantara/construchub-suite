/**
 * Sincronización inteligente por diffs versionados (ADR-003 §5 / ADR-004 §4).
 *
 * F-C.5: el CICLO vive ahora en @suite/sync (modo catálogo, F-C.2) — la
 * generalización exacta de este mismo código, maduro en producción. Lo
 * que queda aquí es lo específico de PreconsNav:
 *
 *   - las claves localStorage del ciclo (LS_ULTIMA / LS_VERSION),
 *   - la URL base de las APIs (en el escritorio Tauri el paquete es
 *     estático: se consulta la web de producción con CORS),
 *   - el PUERTO Dexie: versión local (_meta), fetch de meta/diff y la
 *   - aplicación del diff en UNA transacción atómica de IndexedDB: un
 *     diff a medias nunca corrompe la base local (se reintenta en la
 *     próxima ventana).
 *
 * Disparadores (los registra el componente <Sincronizador/>): apertura de
 * la app con red, evento `online` y chequeo periódico conservador (24 h).
 */
import { BASE_RUTAS } from "../rutas"
import {
  verificarYAplicar as cicloCatalogo,
  type PuertoCatalogo,
  type ResultadoVerificacion,
} from "@suite/sync";
import type { DifSync, MetaServidor } from "@suite/precons-datos";
import { db, versionInstalada } from "./db";

/** Claves localStorage del ciclo de sincronización. */
export const LS_ULTIMA = "pn-sync-ultima"; // ISO de la última verificación
export const LS_VERSION = "pn-sync-version"; // última versión aplicada por sync

export type { DifSync, MetaServidor, ResultadoVerificacion };

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown; // presente solo en el escritorio (Tauri)
  }
}

/**
 * URL base de las API de sincronización. En la web es relativa (mismo origen).
 * En el escritorio (Tauri) el paquete es estático y no trae servidor: se usa
 * la URL de producción de la web, que responde con CORS habilitado.
 */
const baseApi = (): string =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window
    ? "https://preconsnav.vercel.app"
    : BASE_RUTAS;

/** El puerto Dexie de PreconsNav para el motor de catálogos de @suite/sync. */
const puertoPreconsnav: PuertoCatalogo = {
  versionLocal: () => versionInstalada(),

  async obtenerMeta(): Promise<MetaServidor> {
    const respuesta = await fetch(`${baseApi()}/api/meta`);
    if (!respuesta.ok) throw new Error(`meta HTTP ${respuesta.status}`);
    return (await respuesta.json()) as MetaServidor;
  },

  async obtenerDif(desde: number): Promise<unknown> {
    const respuesta = await fetch(`${baseApi()}/api/sync?desde=${desde}`);
    if (!respuesta.ok) throw new Error(`sync HTTP ${respuesta.status}`);
    return respuesta.json();
  },

  async aplicarDif(dif: DifSync): Promise<void> {
    await db.transaction(
      "rw",
      [db.sobreGrupos, db.grupos, db.subGrupos, db.renglones, db._meta],
      async () => {
        // Borrados primero (hijos antes que padres), luego upserts (padres antes que hijos)
        await db.renglones.bulkDelete(dif.borrados.renglones);
        await db.subGrupos.bulkDelete(dif.borrados.subGrupos);
        await db.grupos.bulkDelete(dif.borrados.grupos);
        await db.sobreGrupos.bulkDelete(dif.borrados.sobreGrupos);
        await db.sobreGrupos.bulkPut(dif.upserts.sobreGrupos);
        await db.grupos.bulkPut(dif.upserts.grupos);
        await db.subGrupos.bulkPut(dif.upserts.subGrupos);
        await db.renglones.bulkPut(dif.upserts.renglones);
        await db._meta.put(
          { clave: "versionBase", valor: dif.versionBase },
          "versionBase",
        );
      },
    );
  },
};

/**
 * Ciclo completo: consulta novedades y, si las hay, descarga y aplica el
 * diff (el motor de @suite/sync decide; nunca lanza). Además registra
 * en localStorage cuándo fue la última verificación y la versión
 * aplicada — los marca el componente de ajustes.
 */
export async function verificarYAplicar(): Promise<ResultadoVerificacion> {
  const resultado = await cicloCatalogo(puertoPreconsnav);
  if (resultado.estado === "al-dia") {
    localStorage.setItem(LS_ULTIMA, new Date().toISOString());
  } else if (resultado.estado === "actualizada") {
    localStorage.setItem(LS_ULTIMA, new Date().toISOString());
    localStorage.setItem(LS_VERSION, String(resultado.versionBase));
  }
  return resultado;
}
