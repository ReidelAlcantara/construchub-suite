# Bitácora · Fase 3 · Sesión 31 — 2026-12-17

## PWA del shell: la plataforma instalable como app (EJECUTADA)

**Contexto.** Petición del orquestador/propietario: «Implementa PWA
en la plataforma». El módulo de obra ya era instalable (F-D.2: SW
cache-first + manifest, coherente con su arquitectura offline-first
con Dexie); el shell de la suite no tenía manifest, ni iconos, ni SW.
Esta sesión lo convierte en PWA **sin tocar una sola línea de los
flujos de sesión y datos** — la diferencia arquitectónica clave: el
shell es SSR con sesiones (Better Auth + cookie legacy + middleware
SEC-10), así que el patrón cache-first del módulo de obra NO es
trasladable sin riesgo de servir HTML de otra sesión o respuestas de
API con cookies.

**Estado:** cerrada; PR con CI verde, humo del SW 16/16, build de
producción del shell en verde y `/offline` prerenderizada.

### Qué se hizo

1. **Manifest + iconos.** `apps/plataforma/public/manifest.webmanifest`
   (nombre «ConstruHub Suite», `start_url /panel`, `display:
   standalone`, fondo `#f7f5f2` — el blanco perla de `--ui-fondo` — y
   `theme_color #0b0f1a`). Iconografía nueva en `public/`: `icon.svg`
   (la «C» de la suite: arco de obra en violeta `--ui-marca` con
   trazo cian de acento, esquinas redondeadas sobre noche profunda),
   `icon-192.png`, `icon-512.png` (propósito `any maskable`) y
   `favicon-32.png`, generados desde el SVG con cairosvg y
   verificados contra píxeles en blanco. El layout raíz enlaza el
   manifest y los iconos en `metadata` (`icons.icon` + `icons.apple`).

2. **Service worker «que respeta sesiones»** (`public/sw.js`). Tres
   reglas, alineadas con la topología real del shell:
   - **Navegación**: siempre a red; sin red → `/offline` precacheada.
     **Jamás se cachea HTML**: el shell es SSR con sesión y servir un
     HTML cacheado sería servir la sesión de otro usuario. La
     respuesta de `/panel` (con datos de sesión) no entra al cache.
   - **APIs y POST**: siempre a red, jamás interceptadas
     (`/api/*`, `/obra/api/*`, `/gestion/api/*`, `/precons/api/*`):
     login y Better Auth, sync del inversionista, los 12 flujos FD y
     el cron quedan exactamente como estaban. Un 401 del middleware
     SEC-10 sin sesión sigue siendo la respuesta correcta, sin cache
     de por medio.
   - **Assets**: cache-first para lo inmutable (`/_next/static/`
     hasheado por el build, iconos, manifest, `/precons/data/`) y
   stale-while-revalidate para el resto del origen (CSS/JS sueltos,
     imágenes). Precache en `install` con `allSettled` (un icono que
     faltara en un despliegue viejo no rompe la instalación) y
     limpieza de caches viejos en `activate`.

3. **Página `/offline`** (`src/app/offline/page.tsx`): estática
   (prerenderizada por el build), sin datos ni llamadas al servidor,
   vestida con el ADN de `@suite/ui` (`ui-tarjeta--fuerte`,
   `ui-texto-gradiente`, `ui-boton--primaria`, `ui-fondo-ambiente`) —
   aviso claro de sin conexión y botón «Reintentar» hacia `/panel`.

4. **Registro** (`src/app/registro-sw.tsx`): componente cliente del
   layout raíz, patrón del `RegistroSW` del módulo de obra — solo en
   https: (en dev no existe el SW público del puerto de desarrollo y
   no ensucia el log). El SW se registra con scope `/` y el manifest
   declara `scope /`: cubre los tres módulos montados sin interferir
   en sus APIs.

### Evidencia

- **Humo del SW en Node** (`scripts/humo-sw-plataforma.mjs`, fuera del
  repo): entorno simulado de Service Worker APIs ejecutando el
  `sw.js` real — **16/16**: parsea y registra listeners; precachea 5
  entradas; las 4 familias de APIs nunca se interceptan; la navegación
  sin red sirve `/offline` (y NO un HTML cacheado); `_next/static` es
  cache-first; POST y cross-origin quedan fuera; el manifest es JSON
  válido con sus 3 iconos presentes en `public/`; `activate` borra
  caches viejos.
- **Typecheck del shell** en verde; **tests de plataforma 14/14**;
  **build de producción en verde** con los secretos dummy de la CI
  (el build local sin secretos falla igual en `main` — verificado
  con stash — porque exige `JWT_SECRET`/`BETTER_AUTH_SECRET`; la CI
  los inyecta). En el build: `○ /offline` prerenderizada y el check
  del repo «ninguna ruta con guard prerenderizada» sigue OK.
- Sin migraciones, sin cambios de esquema, sin nuevas dependencias:
  todo el PWA vive en `public/` + 2 componentes TSX + metadata del
  layout.

### Riesgos y mitigaciones

- **Riesgo mayor (evitado por diseño): servir contenido de otra
  sesión.** El SW jamás cachea HTML ni respuestas de API; solo
  assets estáticos y la página `/offline` (sin datos). La navegación
  es network-first con fallback fijo.
- **Riesgo menor: SW viejo quedado activo tras un despliegue.**
  `activate` borra los caches con otro nombre (`plataforma-shell-v1`);
  subir la versión del cache en un futuro redesarrollo es el
  procedimiento estándar (idéntico al módulo de obra).
- **Reversión:** borrar `registro-sw.tsx` del layout y los archivos
  de `public/`; el SW instalado muere en cuanto un GET a `/sw.js`
  devuelva 404 en el siguiente navigate (los navegadores purgan el
  registro del SW que ya no carga).

### Desviación respecto al plan

Ninguna: función pedida expresamente por el orquestador fuera de la
planificación por fases (registrada aquí como adenda implícita de la
sesión). Plataforma 0.4.0 → **0.4.1**; monorepo 0.30.0 → **0.30.1**
(PATCH: sin cambios de contrato ni de datos).
