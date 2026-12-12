// ===================================================================
// NEXT CONFIG — apps/plataforma (F-D.3)
// ===================================================================
// El shell de la suite. La API de sync del módulo PreconsNav (sus
// tablas viven en la BD de preconsnav) se PROXYA al despliegue actual
// durante la transición — misma regla que aplicará al resto al montar
// módulos: los datos siguen en su base hasta F-D.6.
// ===================================================================
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    // Base de montaje del módulo PreconsNav (rutaInterna del paquete):
    // todos los enlaces internos y los fetch de datos bajo /precons.
    NEXT_PUBLIC_PRECONS_BASE: '/precons',
  },
  async rewrites() {
    const apiPrecons = process.env.PRECONS_API_URL ?? "https://preconsnav.vercel.app"
    return [
      // La API de sincronización del módulo público, transparente para
      // el cliente (mismo origen; sin CORS).
      { source: "/precons/api/meta", destination: `${apiPrecons}/api/meta` },
      { source: "/precons/api/sync", destination: `${apiPrecons}/api/sync` },
    ]
  },
}

export default nextConfig
