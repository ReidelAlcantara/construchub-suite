// ===================================================================
// CONFIGURACIÓN VITE — ConstrucHub Desktop
// ===================================================================
// La app web original es una SPA (una sola page.tsx sin router de
// URL). Aquí construimos el MISMO frontend con Vite para el webview
// de Tauri:
//   - Alias "@" → ./src (mismo import map que el repo web)
//   - Tailwind CSS 4 vía plugin oficial
//   - stripUseClient: elimina las directivas 'use client' de Next.js
//     (inofensivas en Vite, pero generan avisos de Rollup)
// ===================================================================

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

/** Elimina directivas 'use client' (herencia del repo Next.js). */
function stripUseClient() {
  return {
    name: 'strip-use-client',
    transform(code: string, id: string) {
      if (id.endsWith('.tsx') || id.endsWith('.ts')) {
        if (code.includes("'use client'") || code.includes('"use client"')) {
          return {
            code: code.replace(/^\s*['"]use client['"];\s*$/gm, ''),
            map: null,
          }
        }
      }
      return null
    },
  }
}

const host = process.env.TAURI_DEV_HOST

export default defineConfig({
  plugins: [react(), tailwindcss(), stripUseClient()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // PostCSS en línea VACÍO y explícito: Tailwind 4 corre por el plugin
  // @tailwindcss/vite, no por PostCSS. Sin esto, Vite busca postcss.config
  // subiendo por el árbol de directorios y hereda el del repo web
  // (plugins en formato Next, inválidos para Vite) — en CI rompe el build
  // del desktop. La config en línea desactiva esa búsqueda.
  css: {
    postcss: { plugins: [] },
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? { protocol: 'ws', host, port: 1421 }
      : undefined,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: {
    target: 'chrome110',
    outDir: 'dist',
    chunkSizeWarningLimit: 2500,
    sourcemap: false,
  },
})
