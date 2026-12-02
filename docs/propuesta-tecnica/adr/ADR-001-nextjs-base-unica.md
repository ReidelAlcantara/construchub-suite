# ADR-001: Next.js 16 como base única de UI para todas las plataformas

**Estado:** Propuesto (Sección 1) · **Fecha:** 2026-12-02 · **Decisor:** GLM 5.3, aprobación pendiente del orquestador

## Contexto

PreconsNav debe existir como Web PWA, Mini App de Telegram y aplicación de escritorio Windows, con **un solo repo de código**. La UI debe ser moderna, amigable, accesible y ligera (conectividad cubana intermitente y costosa).

## Decisión

Usar **Next.js 16 (App Router) con TypeScript estricto** como única base de UI y lógica de presentación:

- Web/PWA: servida en Vercel (SSR/estático híbrido + service worker).
- Telegram Mini App: la misma URL/bundle web dentro del WebView de Telegram con `@telegram-apps/sdk` para theming y datos del usuario.
- Escritorio: el frontend se empaqueta en Tauri 2 (salida estática del lado cliente + API routes donde aplique vía servidor ligero o pre-empaquetado de datos).

## Justificación

- Un solo código de UI reduce a la mitad el costo de mantenimiento de 3 plataformas.
- El ecosistema Next.js (App Router, RSC, `next-pwa`/Serwist, Image Optimization) cubre PWA y rendimiento con configuración mínima.
- Deploy nativo en Vercel (requisito del orquestador, plan Hobby).
- La lógica de dominio (jerarquía PRECONS, búsqueda) vive en el cliente → misma lógica offline en las 3 plataformas.

## Consecuencias

- La app de escritorio necesita una estrategia para API routes (en F3 se decide: datos pre-empaquetados + sync directo a la API de Vercel, sin backend local).
- Telegram requiere pruebas en su WebView (limitaciones de descarga y almacenamiento).

## Alternativas descartadas

- **React SPA pura (Vite):** viable, pero pierde SSR/SEO para la web pública y obliga a cablear PWA y despliegue a mano; Next 16 lo trae integrado.
- **Flutter/React Native + web:** dos runtimes, widgets no nativos en escritorio (RN Windows en mantenimiento mínimo), mayor peso de binarios.
