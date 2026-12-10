/** @type {import('next').NextConfig} */

// El build de escritorio (Tauri, F3) empaqueta un sitio ESTÁTICO: se construye
// con NEXT_OUTPUT=export (script `build:desktop`). El build web (Vercel)
// mantiene el servidor Next y un rewrite que conserva vivas las URLs antiguas
// de la ficha (/renglon/230101 → /renglon?codigo=230101).
const esExport = process.env.NEXT_OUTPUT === "export";

const nextConfig = {
  reactStrictMode: true,
  ...(esExport ? { output: "export" } : {}),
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
