// ===================================================================
// NEXT CONFIG — Control de Obra (F-D.2: port de Vite a Next.js 16)
// ===================================================================
// La app es un SPA 100 % cliente (Dexie offline-first) montado en App
// Router: las vistas no cambian, solo el andamiaje. Los env «VITE_*»
// del proyecto Vercel se inlinean aquí — Vercel expone TODAS las
// variables del proyecto al build, así que el cliente sigue horneando
// el secreto de servicio de F-0.1 SIN renombrar variables en Vercel.
// ===================================================================
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    // F-0.1: el cliente envía 'x-sync-secret' con la MISMA clave que
    // SYNC_SERVICE_SECRET en el servidor. Vite la horneaba desde la
    // variable del proyecto; Next la hornea desde aquí.
    VITE_SYNC_SECRET: process.env.VITE_SYNC_SECRET ?? "",
    VITE_API_BASE: process.env.VITE_API_BASE ?? "",
    // F-E: los flujos FD viven SOLO en el shell (rutas /obra/api/
    // gestion/* y /obra/api/precons/* montadas allí); este despliegue
    // legacy redirige al shell desde F-D.7(b) — la bandera en OFF
    // retira la UI de los flujos de este huésped.
    NEXT_PUBLIC_FLAGS_FD: "",
  },
  async headers() {
    return [
      {
        // El service worker nunca se cachea (shell offline siempre fresco).
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
