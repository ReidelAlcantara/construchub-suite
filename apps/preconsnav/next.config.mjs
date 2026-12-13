/** @type {import('next').NextConfig} */

import { readFileSync } from "node:fs";

// El build de escritorio (Tauri, F3) empaqueta un sitio ESTÁTICO: se construye
// con NEXT_OUTPUT=export (script `build:desktop`). El build web (Vercel)
// mantiene el servidor Next y un rewrite que conserva vivas las URLs antiguas
// de la ficha (/renglon/230101 → /renglon?codigo=230101).
const esExport = process.env.NEXT_OUTPUT === "export";

// F-D.5(a): la versión de ESTE despliegue (la que el vigía compara con
// /version.json) es la de su package.json — no la del paquete módulo.
// Sin esto el diálogo de actualización entraba en bucle (versión horneada
// del paquete siempre menor que la del version.json del despliegue).
const versionApp = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
).version;

const nextConfig = {
  reactStrictMode: true,
  ...(esExport ? { output: "export" } : {}),
  env: {
    NEXT_PUBLIC_APP_VERSION: versionApp,
  },
  // `output: export` no soporta rewrites: solo se declaran en el build web.
  async rewrites() {
    if (esExport) return [];
    return [
      {
        source: "/renglon/:codigo",
        destination: "/renglon?codigo=:codigo",
      },
    ];
  },
};

export default nextConfig;
