/**
 * Lee el CHANGELOG.md de la raíz del repo para la pantalla Novedades.
 * SOLO para componentes de servidor (usa node:fs; los componentes cliente
 * reciben el contenido por props desde su page.tsx).
 * (Lineamiento del proyecto: el changelog queda enlazado desde la aplicación.)
 */
import fs from "node:fs";
import path from "node:path";

export function leerChangelog(): string {
  try {
    return fs.readFileSync(path.join(process.cwd(), "CHANGELOG.md"), "utf-8");
  } catch {
    return "# Changelog\n\n(No disponible)";
  }
}
