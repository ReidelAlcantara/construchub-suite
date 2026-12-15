// ===================================================================
// NEXT CONFIG — apps/plataforma (F-D.3 · F-D.5(c))
// ===================================================================
// El shell de la suite. La API de sync del módulo PreconsNav se proxya
// al despliegue que la hospeda (mismo origen, sin CORS) y desde
// F-D.5(c) las 103 rutas API del módulo de gestión viajan igual:
// /gestion/api/* al despliegue que las hospeda. En cada fetch viaja la
// cookie de sesión de plataforma y el puente dual de F-D.1 la resuelve
// contra el usuario legacy en la base consolidada.
// ===================================================================
import type { NextConfig } from "next";
import { readFileSync } from "node:fs";

// F-D.5(a): la «versión de la app» que muestra el módulo montado (Ajustes)
// es la del shell — el huésped es quien despliega; sin canal propio.
const versionPlataforma = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
).version;

const nextConfig: NextConfig = {
  env: {
    // Bases de montaje de los módulos (rutaInterna de cada paquete):
    // todos los enlaces internos y los fetch se prefijan por aquí.
    NEXT_PUBLIC_PRECONS_BASE: "/precons",
    NEXT_PUBLIC_OBRA_BASE: "/obra",
    NEXT_PUBLIC_GESTION_BASE: "/gestion",
    NEXT_PUBLIC_APP_VERSION: versionPlataforma,
  },
  async rewrites() {
    const apiPrecons =
      process.env.PRECONS_API_URL ?? "https://preconsnav.vercel.app";
    const apiGestion =
      process.env.GESTION_API_URL ?? "https://construc-hub-nine.vercel.app";
    return [
      // La API de sincronización del módulo público, transparente para
      // el cliente (mismo origen; sin CORS).
      { source: "/precons/api/meta", destination: `${apiPrecons}/api/meta` },
      { source: "/precons/api/sync", destination: `${apiPrecons}/api/sync` },
      // F-D.5(c): las 103 rutas API del módulo de gestión, transparentes
      // para el cliente (mismo origen; sin CORS) — la cookie de sesión
      // de plataforma viaja en cada fetch y el despliegue que las
      // hospeda la puentea al usuario legacy (pila dual de F-D.1).
      {
        source: "/gestion/api/:path*",
        destination: `${apiGestion}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
