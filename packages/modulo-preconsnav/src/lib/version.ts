/**
 * Versión de ESTA build de la app. Fuente de verdad: package.json (único
 * sitio que se bumpea por tanda); version.json y el manifiesto del updater
 * se derivan de él y del CHANGELOG (herramientas/ingesta/generar-version.mjs).
 */
import pkg from "../../package.json";

export const VERSION_APP: string = pkg.version;
