/**
 * Versión de ESTA build de la app. Fuente de verdad: el package.json de
 * QUIEN HOSPEDA el módulo (versión del despliegue); version.json y el
 * manifiesto del updater se derivan de él y del CHANGELOG.
 *
 * F-D.5(a) — bug de producción: la versión horneada era siempre la del
 * PAQUETE (0.1.0) aunque quien despliega sea apps/preconsnav (0.11.0);
 * el vigía comparaba version.json (0.11.0) > VERSION_APP (0.1.0) y el
 * diálogo de actualización reaparecía tras cada recarga. El huésped
 * inyecta NEXT_PUBLIC_APP_VERSION en su next.config (env de build);
 * sin ella (tests del paquete) cae a la versión del paquete.
 */
import pkg from "../../package.json";

export const VERSION_APP: string =
  process.env.NEXT_PUBLIC_APP_VERSION ?? pkg.version;
