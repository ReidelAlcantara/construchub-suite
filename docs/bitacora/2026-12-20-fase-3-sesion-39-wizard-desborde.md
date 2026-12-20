# Bitácora Fase 3 · Sesión 39 — 2026-12-20

## El botón «Siguiente» del wizard de primer uso se desborda

- **Sección:** reporte del orquestador. «Cuando la plataforma
  construchub reproduce el wizard por primera vez uno de los botones
  de siguiente se desborda del contenedor del wizard.»
- **Alcance:** localizar el wizard (onboarding de primer uso de
  ConstrucHub, montado en el dashboard del módulo dentro del shell),
  reproducir el desbordamiento con medición real, corregir y blindar.

## El wizard

`OnboardingPrimerUso` (`packages/modulo-construchub/src/presentation/
components/compartidos/onboarding.tsx`) — diálogo de 3 pasos que se
muestra UNA vez por navegador (flag `construchub-onboarding-v1` en
localStorage) la primera vez que se entra al dashboard de `/gestion`:

1. Bienvenida (Siguiente)
2. Navegación (Atrás + Siguiente)
3. Estados (Atrás + Ver novedades + Explorar la app)

## La reproducción (evidencia del defecto)

E2E de reproducción (login → `/gestion` con el flag sin marcar →
medir `getBoundingClientRect` del botón contra el rect del diálogo):

- **Paso 3, 360 px de viewport:** `Explorar la app` se salía
  **+151 px** del borde derecho del diálogo. La fila
  `justify-between` —puntos de progreso a la izquierda, botones a la
  derecha— no tenía `flex-wrap`: Atrás (63) + Ver novedades (122) +
  Explorar la app (127) + puntos (29) + gaps ≈ 386 px contra ~320 px
  útiles del diálogo.
- El desborde existía también en 375/390/414 px; desaparecía hacia
  768 px (el diálogo crece a `sm:max-w-md` y la fila cabe).

## La corrección

En la fila de acciones y en el grupo de botones de `onboarding.tsx`:
`flex-wrap` (+ `justify-end` en el grupo). En móvil los botones
envuelven en más de una línea dentro del diálogo; en escritorio la
fila única se conserva. Sin cambios de textos, orden ni accesibilidad
(los `aria` del progressbar intactos).

## El e2e de regresión

`apps/plataforma/e2e/wizard-primer-uso.spec.ts` — mide los 3 pasos
del wizard en 6 anchos (360/375/390/414/480/768): cada botón visible
(Siguiente, Atrás, Ver novedades, Explorar la app) debe quedar dentro
del rect del diálogo (tolerancia 1 px). Eficiente: un solo login; el
reload reabre el wizard porque el flag solo se marca al cerrarlo.

## Versionado

- `modulo-construchub` 1.44.5 → **1.44.6** (el fix)
- `apps/plataforma` 0.6.2 → **0.6.3** (el spec nuevo)
- monorepo 0.33.2 → **0.33.3**

## Evidencia

- Reproducción pre-fix: paso 3 desborda +151 px a 360 px.
- Post-fix: los 6 anchos × 3 pasos, todos los botones dentro
  (máximo margen derecho: −24 px).
- Suite e2e del shell: **18/18** (17 previas + la nueva).
- Build del shell en verde; verificación de rutas dinámicas OK.
