import type { NextConfig } from "next";

// ===================================================================
// CONFIGURACIÓN DE NEXT.JS - ConstrucHub
// ===================================================================
// - reactStrictMode: desactivado para evitar doble render que afecta
//   algunas animaciones de Framer Motion en desarrollo.
// - images: permite optimizar imágenes locales y remotas.
//
// Nota: NO usamos output: "standalone" porque el deploy es en Vercel,
// que maneja su propia optimización. Si en el futuro se quiere hacer
// deploy self-hosted (Docker/VPS), descomentar la línea correspondiente.
// ===================================================================

const nextConfig: NextConfig = {
  reactStrictMode: false,
  // Las imágenes SVG se sirven como archivos estáticos (no se optimizan).
  // remotePatterns: permite usar next/image con URLs de Cloudinary
  // (las fotos de obras y adjuntos se sirven desde res.cloudinary.com).
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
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
  // Para deploy self-hosted (Docker/VPS), descomentar:
  // output: "standalone",
};

export default nextConfig;
