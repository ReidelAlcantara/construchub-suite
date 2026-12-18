# Bitácora Fase 3 · Sesión 36 — 2026-12-18

## Botón «Volver al panel de la suite» en cada módulo montado

- **Sección:** pedido directo del orquestador («un botón en cada
  plataforma por el cual se retorne hacia el panel principal de la
  suite»). No es una sección F-X.N del plan: es una mejora de
  usabilidad de la suite unificada, coherente con F-D.7 (cutover de
  dominios — los tres módulos ya viven en el shell) y con el espíritu
  del conmutador de F-D.3.
- **Alcance:** los tres chromes de módulos
  (`modulo-preconsnav/components/barra-superior.tsx`,
  `modulo-controlobra/views/TopBar.tsx`,
  `modulo-construchub/…/dashboard-shell.tsx`), la spec e2e nueva del
  shell, versiones/changelogs de las cuatro apps y el monorepo.

## El problema (por qué)

Desde el cutover de F-D.7 los tres módulos viven montados en el shell
bajo sesión de plataforma, pero dentro de cada uno solo podía volverse
al panel con el botón del navegador — el usuario perdía la noción de
«estoy en una suite de módulos hermanos» y el flujo de volver era
inconsistente con el de entrar (tarjetas del conmutador).

## La decisión (qué se hizo)

**Un botón por módulo, en su chrome principal, visible solo montado
en el shell.** El gate es el mecanismo idiomático del repo — la base
de montaje `BASE_RUTAS` de cada paquete (vacía en las apps raíz):

| Módulo | Dónde | Cómo se ve |
|---|---|---|
| PreconsNav | Barra superior (junto al interruptor de tema) | Botón bordeado «🎛️ Panel» (icono solo en móvil) |
| Control de Obra | TopBar (junto al chip de versión) | Insignia glass «▦ Panel», `.no-print` (móvil: icono) |
| ConstrucHub | Header del dashboard (junto a novedades) | Botón fantasma con LayoutGrid |

Los tres apuntan a `/panel` con `<Link>` de Next (navegación real del
cliente, sesión intacta) y comparten el **nombre accesible uniforme**
«Volver al panel de la suite» — un solo e2e cubre el flujo completo.

**Por qué un gate y no un botón siempre visible:** las apps raíz
(`apps/preconsnav`, `apps/control-obra`, `apps/construchub` servida en
su propio despliegue legacy) y la app de escritorio de ConstrucHub no
tienen ningún panel al que volver — mostrarles un botón roto sería un
regreso del mundo pre-fusión. `BASE_RUTAS !== ''` es exactamente
«estoy montado en el shell» (horneada por el next.config de
plataforma: `/precons`, `/obra`, `/gestion`).

## Detalles que importaron

- **Control de Obra:** el botón lleva `no-print` — el reporte
  imprimible de la obra oculta toda la toolbar y el botón no debía
  colarse en el papel (misma clase que usa ReporteImprimible).
- **PreconsNav:** la barra ya se oculta en la bienvenida (`ruta ===
  '/'`); el botón hereda esa composedión y no aparece en la portada
  del módulo.
- **ConstrucHub:** el Button del módulo soporta `asChild` (Slot) — el
  botón envuelve el `Link`, conservando el estilo fantasma del header.
- **E2E (`apps/plataforma/e2e/volver-panel.spec.ts`):** tres pruebas
  (una por módulo): botón presente → clic → `/panel` con el
  conmutador visible (sesión intacta). La de gestión intercepta
  `/gestion/api/**` con el contrato del módulo ANTES de navegar
  (patrón de gestion.spec — nada sale a producción en E2E).
- **El índice de precons no muestra el botón** y así se documenta en
  la spec: la barra (y todo su contenido) solo existe en las páginas
  internas del módulo.

## Versionado

- Monorepo `0.32.2` → **`0.33.0`** (funcionalidad nueva de suite).
- `apps/preconsnav` `0.11.0` → **`0.12.0`** (CHANGELOG.md +
  version.json regenerado — el vigía de actualizaciones lo sirve).
- `apps/control-obra` `1.6.0` → **`1.7.0`** (changelog.ts: el diálogo
  de novedades lo muestra una vez por versión); paquete
  `modulo-controlobra` 0.2.0 → 0.3.0.
- `apps/construchub` `1.44.3` → **`1.44.4`** (versions.ts ×2
  sincronizadas: paquete y escritorio).
- `apps/plataforma` `0.5.0` → **`0.6.0`**.

## Evidencia

- **Local:** builds de los tres paquetes verdes; lint/typecheck en
  verde (warnings heredados, ya documentados); build del shell con el
  pipeline completo en verde; `e2e:setup` reproduce la topología de
  producción (13 vistas, sesión siembra por vistas) — todo idéntico a
  la verificación de la sesión 35.
- **CI del PR:** 16/16 checks en verde, incluido el job e2e del shell
  con la spec nueva (tres pruebas de retorno al panel).
- **Producción:** deploy del shell READY tras fusionar; los tres
  botones servidos en sus rutas (verificado por el e2e de CI contra
  el build real).

## Riesgos y mitigaciones

- **El botón aparece donde no debe / no aparece donde debe:** el gate
  es una constante de build (`BASE_RUTAS`) horneada por cada host —
  sin lógica de runtime que desalinearse; las apps raíz compilan sin
  el botón (base vacía) y solo el shell lo hornea con valor.
- **Reflujo de las barras:** el botón es un elemento flex `shrink-0`
  más en cada barra; en móvil solo enseña icono (los tres), el mismo
  patrón de los elementos vecinos — sin quiebres de layout.
- **Reporte imprimible de obra:** `.no-print` evita que el botón salga
  en papel (regla existente del módulo para toda la toolbar).

## Desviación respecto al plan

Ninguna funcional: pedido directo del orquestador, ejecutado como
sesión 36 con versionado completo. El plan sigue su curso con la fase
F-F (CalcMat + FD-5/FD-6) como siguiente sección.
