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
  // F-E: los flujos FD del montaje vivo viven SOLO en el shell (sus
  // rutas /api/fd/* y /obra/api/* no existen en este despliegue, que
  // desde F-D.7(b) redirige al shell). La bandera en OFF retira la
  // UI de los flujos de este huésped legacy (reversión por despliegue).
  env: {
    NEXT_PUBLIC_FLAGS_FD: "",
  },
  // Las imágenes SVG se sirven como archivos estáticos (no se optimizan).
  // remotePatterns: permite usar next/image con URLs de Cloudinary
  // (las fotos de obras y adjuntos se sirven desde res.cloudinary.com).
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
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
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // SEC-14: HSTS — fuerza HTTPS durante 2 años (con preload).
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          // SEC-14: CSP real (la de images solo cubría el optimizador).
          // Next requiere inline para el bootstrap y estilos inyectados.
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; " +
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
              "style-src 'self' 'unsafe-inline'; " +
              "img-src 'self' data: blob: https://res.cloudinary.com; " +
              "font-src 'self' data:; " +
              // v1.43.2: connect-src incluye api.cloudinary.com — la
              // subida DIRECTA de anexos del expediente (acta de inicio,
              // contrato, ofertas…) va por XHR del navegador a la API de
              // Cloudinary con firma del servidor (burla el límite ~4.5
              // MB del cuerpo en Vercel para PDF escaneados grandes).
              "connect-src 'self' https://res.cloudinary.com https://api.cloudinary.com; " +
              // SEC-24 (v1.26.1): frame-src es obligatorio para el visor de
              // adjuntos — sin él, default-src 'self' bloqueaba el iframe de
              // Cloudinary («Este contenido está bloqueado…»). blob: permite
              // cargar el PDF descargado localmente (fetch → objectURL).
              "frame-src 'self' blob: https://res.cloudinary.com; " +
              "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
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
