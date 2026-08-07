import type { NextConfig } from "next";

// ===================================================================
// CONFIGURACIÓN DE NEXT.JS - ConstrucHub
// ===================================================================
// - output: "standalone" permite despliegues optimizados en contenedores.
// - reactStrictMode: desactivado para evitar doble render que afecta
//   algunas animaciones de Framer Motion en desarrollo.
// - images: permite optimizar imágenes locales y remotas.
// ===================================================================

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: false,
  // Las imágenes SVG se sirven como archivos estáticos (no se optimizan).
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  // Cabeceras de seguridad para producción.
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]
  },
  // Para empaquetado estático con Capacitor, descomentar:
  // output: 'export',
  // trailingSlash: true,
  // images: { unoptimized: true },
};

export default nextConfig;
