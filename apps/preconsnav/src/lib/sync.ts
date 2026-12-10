/**
 * Sincronización inteligente por diffs versionados (ADR-003 §5 / ADR-004 §4).
 *
 * Ciclo completo del lado del cliente:
 *   1. GET /api/meta → versión vigente en el servidor (respuesta diminuta).
 *   2. Si el servidor va por delante de la base local → GET /api/sync?desde=N.
 *   3. Aplicación del diff en UNA transacción atómica de IndexedDB: un diff a
 *      medias nunca corrompe la base local (se reintenta en la próxima ventana).
 *
 * Disparadores (los registra el componente <Sincronizador/>): apertura de la
 * app con red, evento `online` y chequeo periódico conservador (24 h).
 */
import { db, versionInstalada } from "./db";
import type { Grupo, Renglon, SobreGrupo, SubGrupo } from "./tipos";

/** Claves localStorage del ciclo de sincronización. */
export const LS_ULTIMA = "pn-sync-ultima"; // ISO de la última verificación
export const LS_VERSION = "pn-sync-version"; // última versión aplicada por sync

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

export type ResultadoVerificacion =
  | { estado: "sin-base" } // base local vacía: el seed empaquetado se encarga
  | { estado: "al-dia"; servidor: number } // nada que descargar
  | { estado: "actualizada"; versionBase: number; novedades: number }
  | { estado: "sin-conexion" } // offline u error: silencioso, es lo normal
  | { estado: "invalida" }; // respuesta del servidor corrupta: no se toca nada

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
    : "";

/**
 * Valida la FORMA del diff antes de tocar la base local: tipos correctos y
 * códigos y números presentes. Defensa contra respuestas corruptas o inyectadas.
 */
export function esValidoDif(dif: unknown): dif is DifSync {
  const d = dif as DifSync;
  if (!d || typeof d !== "object") return false;
  if (!Number.isInteger(d.versionBase) || d.versionBase < 1) return false;
  if (typeof d.fecha !== "string") return false;
  const u = d.upserts,
    b = d.borrados;
  if (!u || !b) return false;
  const esLista = (x: unknown) => Array.isArray(x);
  if (![u.sobreGrupos, u.grupos, u.subGrupos, u.renglones].every(esLista)) return false;
  if (![b.sobreGrupos, b.grupos, b.subGrupos, b.renglones].every(esLista)) return false;
  // Muestreo de integridad: todos los renglones traen código, descripción y subgrupo
  for (const r of u.renglones) {
    if (!r || typeof r.codigo !== "string" || !r.descripcion || typeof r.subGrupoId !== "string") {
      return false;
    }
  }
  return true;
}

/** Cuenta las novedades que trae un diff (para el feedback al usuario). */
function contarNovedades(dif: DifSync): number {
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

/** Aplica el diff en una transacción atómica y actualiza la versión local. */
async function aplicarDif(dif: DifSync): Promise<void> {
  await db.transaction("rw", [db.sobreGrupos, db.grupos, db.subGrupos, db.renglones, db._meta], async () => {
    // Borrados primero (hijos antes que padres), luego upserts (padres antes que hijos)
    await db.renglones.bulkDelete(dif.borrados.renglones);
    await db.subGrupos.bulkDelete(dif.borrados.subGrupos);
    await db.grupos.bulkDelete(dif.borrados.grupos);
    await db.sobreGrupos.bulkDelete(dif.borrados.sobreGrupos);
    await db.sobreGrupos.bulkPut(dif.upserts.sobreGrupos);
    await db.grupos.bulkPut(dif.upserts.grupos);
    await db.subGrupos.bulkPut(dif.upserts.subGrupos);
    await db.renglones.bulkPut(dif.upserts.renglones);
    await db._meta.put({ clave: "versionBase", valor: dif.versionBase }, "versionBase");
  });
}

/**
 * Ciclo completo: consulta novedades y, si las hay, descarga y aplica el diff.
 * Nunca lanza: los problemas de red se reportan como "sin-conexion" (offline es
 * el estado normal de la app, no un error).
 */
export async function verificarYAplicar(): Promise<ResultadoVerificacion> {
  const local = await versionInstalada().catch(() => null);
  if (local == null) return { estado: "sin-base" };

  try {
    const rMeta = await fetch(`${baseApi()}/api/meta`);
    if (!rMeta.ok) return { estado: "sin-conexion" };
    const meta = (await rMeta.json()) as MetaServidor;
    if (!Number.isInteger(meta.versionBase)) return { estado: "invalida" };
    if (meta.versionBase <= local) {
      localStorage.setItem(LS_ULTIMA, new Date().toISOString());
      return { estado: "al-dia", servidor: meta.versionBase };
    }

    const rDif = await fetch(`${baseApi()}/api/sync?desde=${local}`);
    if (!rDif.ok) return { estado: "sin-conexion" };
    const dif = await rDif.json();
    if (!esValidoDif(dif)) return { estado: "invalida" };

    await aplicarDif(dif);
    localStorage.setItem(LS_ULTIMA, new Date().toISOString());
    localStorage.setItem(LS_VERSION, String(dif.versionBase));
    return { estado: "actualizada", versionBase: dif.versionBase, novedades: contarNovedades(dif) };
  } catch {
    return { estado: "sin-conexion" };
  }
}
