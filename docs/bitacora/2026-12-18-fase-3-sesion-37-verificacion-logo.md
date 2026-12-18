# Bitácora Fase 3 · Sesión 37 — 2026-12-18

## Verificación del logo de la plataforma ConstrucHub

- **Sección:** pedido directo del orquestador («verifica el logo de la
  plataforma construchub»). Auditoría completa de la identidad visual
  del shell y de los módulos montados, con hallazgo real corregido.
- **Alcance:** logo del panel (`pf-monograma`), iconos PWA del shell
  (`icon.svg` + PNGs + manifest + SW precache), favicon, isotipo del
  módulo ConstrucHub montado en `/gestion` (`logo.tsx` +
  `splash-screen.tsx` del paquete), verificación en producción.

## Qué se verificó (método)

- **Panel y acceso (`/panel`, `/ingresar`):** identidad por monograma
  CSS `pf-monograma` («CH») + wordmark tipográfico — sin imagen, sin
  puntos de falla. Correcto por diseño.
- **Iconos PWA del shell:** los tres PNG (`icon-192/512`,
  `favicon-32`) existen, son RGBA válidos con dimensiones exactas y
  **fieles al SVG de diseño** (verificación de paleta por programa:
  81 % noche `#0b0f1a`, 15 % arco violeta `#7c3aed→#5b21b6`, 1,7 %
  acento cian `#22d3ee`). `manifest.webmanifest` y su precache del SW
  consistentes. En producción: 200.
- **El hallazgo — logo del módulo ConstrucHub roto en el shell:** el
  `Logo` del paquete (`logo.tsx`) y el splash (`splash-screen.tsx`)
  pedían `/icons/icon-192.png`, una ruta **de host**: la sirven el
  despliegue legacy (`apps/construchub/public/icons/`) y el escritorio,
  pero el shell NO (su icono vive en la raíz de `public/`). Montado en
  `/gestion`: **404 en producción** (`curl` directo lo confirma) — el
  splash de arranque y el header del dashboard con la imagen rota,
  silenciosamente en cada visita (y el `internal image response
  failed` de cada log e2e local y CI era exactamente esto).
- **Favicon clásico:** `/favicon.ico` respondía 404 (el navegador que
  pide la ruta raíz no recibía nada; solo funcionaba el icon de
  metadata).

## La corrección

- **Patrón idiomático `rutaInterna` (F-D.3) para los assets del
  módulo** — mismo precedente que los datos de PreconsNav
  (`rutaInterna("/data/precons.json")` → `/precons/data/…` en el
  shell): el isotipo pasa por `rutaInterna("/icons/icon-192.png")`.
  El shell lo sirve bajo `public/gestion/icons/icon-192.png`
  (verificado 200 en producción tras el deploy); el legacy y el
  escritorio siguen sirviendo `/icons/*` igual que antes (base vacía).
- **`favicon.ico` del shell** generado desde `icon.svg` (16/32/48) —
  la ruta raíz que piden los navegadores responde 200.
- **E2E de regresión** (`apps/plataforma/e2e/logo-gestion.spec.ts`):
  el isotipo responde 200 en `/gestion` (waitForResponse), ningún
  `<img>` del dashboard queda sin decodificar (`naturalWidth > 0`),
  y los iconos raíz del shell + manifest + favicon.ico responden 200.

## Versionado

- Monorepo `0.33.0` → **`0.33.1`** (fix).
- `apps/construchub` `1.44.4` → **`1.44.5`** (versions.ts ×2
  sincronizadas: paquete y escritorio).
- `apps/plataforma` `0.6.0` → **`0.6.1`**.

## Lección (para el repo)

Los **assets de un módulo montable no pueden usar rutas absolutas de
host** (`/icons/…`): la ruta pertenece a quien hospeda. Toda referencia
debe pasar por `rutaInterna` — el mismo contrato que ya cumplen los
enlaces y los fetch de los módulos. El 404 fue silencioso durante
meses precisamente porque la imagen rota no revienta nada: solo se ve
mal (el logo partido del splash es la primera impresión del módulo
dentro de la suite).

## Evidencia

- Local: builds de los tres paquetes en verde; lint/typecheck sin
  errores; e2e del shell completo (14 + 2 nuevos) en verde.
- CI del PR: 16/16 checks en verde.
- Producción: deploy READY; `/gestion/icons/icon-192.png` → 200
  (404 antes), `/favicon.ico` → 200 (404 antes), iconos PWA → 200.
