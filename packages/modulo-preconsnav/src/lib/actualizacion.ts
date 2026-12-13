/**
 * Comprobación e instalación de actualizaciones de la APP (Sección 12).
 *
 * Web: /version.json (estático en cada deploy) comparado con la versión de
 * esta build. Escritorio: comandos Rust del plugin updater (firma minisign
 * verificada contra la clave pública de tauri.conf.json) con progreso por
 * eventos. La UI es la MISMA en ambos (ADR-001: una sola base de código).
 *
 * F-D.5(a) — bugs de producción: el canal de versiones (version.json +
 * service worker) pertenece SOLO al despliegue que posee la app (base
 * vacía, apps/preconsnav en su dominio). Cuando el módulo va montado
 * en un huésped (BASE_RUTAS, p. ej. /precons del shell) NO hay canal
 * propio: las "actualizaciones del módulo" llegan con cada deploy del
 * huésped. Antes el vigía consultaba el version.json del standalone
 * (0.11.0) contra la versión del PAQUETE (0.1.0) y el diálogo reaparecía
 * tras cada recarga: bucle infinito reportado en producción.
 */
import { BASE_RUTAS, rutaInterna } from "../rutas"
import { VERSION_APP } from "./version";

/** Una versión nueva disponible, lista para mostrar. */
export interface ActualizacionApp {
  version: string;
  /** Viñetas del CHANGELOG de esa versión (máx. 6 en el diálogo). */
  notas: string[];
  /** "2026-12-04" (web) o ISO del manifiesto (escritorio). */
  fecha: string;
}

/** Compara dos versiones semánticas: -1 si a<b, 0 si iguales, 1 si a>b. */
export function compararVersiones(a: string, b: string): number {
  const na = a.split(".").map(Number);
  const nb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(na.length, nb.length); i++) {
    const d = (na[i] ?? 0) - (nb[i] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}

/** ¿Corremos dentro del escritorio de Tauri? (el WebView define esto). */
export function enEscritorio(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/** Demo del diálogo: ?probar-actualizacion en la URL (para ver el diseño). */
const DEMO: ActualizacionApp = {
  version: "9.9.9",
  notas: [
    "Diálogo de actualización con las novedades de cada versión.",
    "Al presionar «Actualizar ahora» la app carga la nueva versión.",
    "El botón de Ajustes comprueba la base de datos y la app.",
  ],
  fecha: new Date().toISOString().slice(0, 10),
};

/**
 * ¿Hay una versión nueva de la app? null = no la hay (o no se pudo
 * comprobar: sin red se devuelve null y la app sigue igual).
 */
export async function comprobarActualizacionApp(): Promise<ActualizacionApp | null> {
  // Montado en un huésped (BASE_RUTAS): sin canal propio de versiones —
  // el huésped se despliega entero y su recarga ya sirve el build nuevo.
  if (BASE_RUTAS) return null;

  // Demo del diseño del diálogo (documentada en la biblia Sección 12)
  if (new URLSearchParams(window.location.search).has("probar-actualizacion")) return DEMO;

  if (enEscritorio()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const r = await invoke<{
        disponible: boolean;
        info: { version: string; notas: string; fecha: string } | null;
      }>("comprobar_actualizacion");
      if (r?.disponible && r.info) {
        return {
          version: r.info.version,
          notas: r.info.notas.split("\n").filter(Boolean),
          fecha: r.info.fecha.split(" ")[0],
        };
      }
      return null;
    } catch {
      return null; // sin red, manifiesto inalcanzable…: silencio
    }
  }

  try {
    const resp = await fetch(rutaInterna("/version.json"), { cache: "no-store" });
    if (!resp.ok) return null;
    const paquete = (await resp.json()) as { version: string; notas?: string[]; fecha?: string };
    if (compararVersiones(paquete.version, VERSION_APP) > 0) {
      return { version: paquete.version, notas: paquete.notas ?? [], fecha: paquete.fecha ?? "" };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Carga la nueva versión. Web: recarga la página (la navegación va
 * red-primero por el service worker, así que se sirve el build nuevo).
 * Escritorio: descarga el instalador firmado, lo instala y reinicia la
 * app; el progreso llega por eventos y el invoke no vuelve (el reinicio
 * lo hace Rust).
 */
export async function instalarActualizacionApp(opciones: {
  onProgreso?: (recibidos: number, total: number) => void;
  onInstalando?: () => void;
}): Promise<void> {
  if (enEscritorio()) {
    const { invoke } = await import("@tauri-apps/api/core");
    const { listen } = await import("@tauri-apps/api/event");
    const desusProgreso = await listen<{ recibidos: number; total: number }>(
      "pn-actualizacion-progreso",
      (e) => opciones.onProgreso?.(e.payload.recibidos, e.payload.total),
    );
    const desusInstalando = await listen("pn-actualizacion-instalando", () =>
      opciones.onInstalando?.(),
    );
    try {
      await invoke("instalar_actualizacion");
    } finally {
      desusProgreso();
      desusInstalando();
    }
    return;
  }
  // Web: comprobar el SW antes de recargar (por si hay una versión esperando)
  if ("serviceWorker" in navigator) {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg?.update();
  }
  location.reload();
}
