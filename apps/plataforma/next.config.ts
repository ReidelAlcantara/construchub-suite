// ===================================================================
// NEXT CONFIG — apps/plataforma (F-D.3 · F-D.5(c) · F-D.7)
// ===================================================================
// El shell de la suite: TODAS las APIs viven en este despliegue desde
// F-D.7(a) (rutas físicas /precons/api/* y /gestion/api/*, montadas con
// sus capas servidor). Los proxys de la transición de F-D.5(c) — que
// derivaban al despliegue que hospedaba cada API — se RETIRAN en el
// cutover de dominios de F-D.7(b): los dominios legacy redirigen TODO
// su tráfico a este shell y ya no pueden servir de respaldo. La cookie
// de sesión de plataforma la resuelve la pila dual de F-D.1 contra el
// usuario legacy, ahora DENTRO del propio shell.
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
    // F-E: banderas de funcionalidad por flujo FD-1..12. Por defecto
    // TODOS los flujos de la fase E quedan encendidos; para revertir un
    // flujo se retira de la variable de entorno del proyecto Vercel y
    // se redespliega (la leen servidor y módulos — ver paquetes
    // modulo-*/src/flags.ts y src/infraestructura/flags.ts).
    NEXT_PUBLIC_FLAGS_FD:
      process.env.NEXT_PUBLIC_FLAGS_FD ??
      "FD-1,FD-2,FD-3,FD-4,FD-7,FD-8,FD-9,FD-10,FD-11,FD-12",
  },
};

export default nextConfig;
