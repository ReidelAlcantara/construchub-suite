# Estado de Desarrollo — Biblia del Proyecto PreconsNav

> **Este documento es el registro histórico completo del desarrollo de PreconsNav.** Cada interacción (sección) con el orquestador queda registrada aquí: qué se hizo, qué se decidió, qué quedó pendiente. Se escribe cronológicamente; las secciones nuevas se añaden al final.

---

## Sección 1 — Investigación y Propuesta Técnica

- **Fecha:** 2026-12-02
- **Orquestador:** Reidel Alcantara Castellano
- **Agente de desarrollo:** GLM 5.3 (z.ai)
- **Objetivo de la sección:** analizar el material de referencia (capturas de PRECODI), investigar el PRECONS III, verificar el entorno, crear la infraestructura de repos y CI/CD planificada, y entregar la propuesta técnica completa para aprobación.

### 1.1 Análisis del software PRECODI (capturas aportadas)

Se analizaron con visión artificial las 3 capturas del software PRECODI (archivadas en `docs/investigacion/captura-precodi-*.png`). Hallazgos clave (detalle completo en `docs/investigacion/ANALISIS_PRECODI.md`):

- La pantalla principal es un explorador jerárquico en cascada de **4 paneles sincronizados**: Sobre Grupo (cod. 2 dígitos) → Grupo (3) → SubGrupo (4) → Renglón (5–7 dígitos).
- El renglón muestra: **Código, Descripción, u/m, C. Directo, C.M, C.H, C.E**.
- Regla verificada: **C. Directo = C.M + C.H + C.E** (comprobado en todas las filas transcritas; p. ej. 230101: 0.2173 + 0.6112 + 0 = 0.8285).
- El código del hijo siempre hereda el prefijo del padre (13 → 130 → 1301 → 130101).
- Listado completo de los 46 Sobre Grupos transcritos (01 Movimiento de tierra… 99 registro de cierre), con ejemplos de grupos, subgrupos y renglones literales.

### 1.2 Investigación PRECONS III (web)

Detalle y fuentes en `docs/investigacion/INVESTIGACION_PRECONS_III.md`. Síntesis:

- **PRECONS III** = Sistema de Precios de Construcción y Montaje: **Resolución 173/2025 (MICONS)** + **Resolución 153/2025 (MFP)**, publicadas en la **Gaceta Oficial No. 45 del 12/05/2025** (GOC-2025-200-O45).
- Deroga Res. 38/2021 y 104/2021 (PRECONS II). Vigencia ~julio 2025 (60 días tras publicación); disposiciones transitorias para obras en continuación.
- Alcance: todas las personas jurídicas y naturales (estatales y no estatales) vinculadas a procesos constructivos con entidades estatales.
- Reglas económicas: utilidad máx. **15 %** sobre costos y gastos; tarifas de mano de obra hasta **5×** las vigentes; gastos indirectos con topes.
- Las normas se publican como **PDF por sobregrupo** en micons.gob.cu/marco-normativo (Bases de Costos 2025 PRECONS III, tablas v3.1).
- **Limitación:** los servidores cubanos bloquean descargas desde el exterior (403/timeout); el texto íntegro de la Gaceta y los PDF de normas quedan pendientes. **Acción:** el orquestador los descargará desde Cuba y los aportará en la Sección 2.

### 1.3 Verificación del entorno

- Herramientas: git 2.47.3, Node v24.22.3, npm 11.19.1, Python 3.12.16. ✓
- Conectividad a APIs de GitHub, Vercel y Neon verificada. ✓
- Tokens de sección verificados: GitHub (**ReidelAlcantara**, plan Free), Vercel (**reidelalcantara**, plan Hobby), Neon (**reidelalcantarac**). Guardados fuera del repo con permisos restrictivos; jamás en el historial git.

### 1.4 Infraestructura creada

- **Repo principal (privado):** [github.com/ReidelAlcantara/preconsnav](https://github.com/ReidelAlcantara/preconsnav) — código + documentación.
- **Repo de releases (público):** [github.com/ReidelAlcantara/preconsnav-releases](https://github.com/ReidelAlcantara/preconsnav-releases) — instaladores de escritorio + checksums + docs de instalación (se poblará desde F3).
- **Estructura de documentación** creada conforme a los lineamientos (AGENTS.md §3): `docs/investigacion/`, `docs/propuesta-tecnica/` (+ `adr/`), `docs/flujos-trabajo/`.

### 1.5 Documentación producida en esta sección

| Archivo | Contenido |
|---|---|
| `AGENTS.md` | Lineamientos de desarrollo (versión 1: idioma, SemVer, estructura, changelog, README, biblia, repo de releases, CI/CD, autoría de commits, reglas del agente, flujo por secciones) |
| `README.md` | Presentación del proyecto: qué es, por qué, plataformas, stack, estructura, descargas, autores |
| `CHANGELOG.md` | Entrada inicial [No publicado] con todo lo añadido en la Sección 1 |
| `docs/investigacion/ANALISIS_PRECODI.md` | Análisis completo del software de referencia (jerarquía, columnas, reglas de codificación, transcripciones literales) |
| `docs/investigacion/INVESTIGACION_PRECONS_III.md` | Investigación normativa y de contexto con fuentes citadas |
| `docs/propuesta-tecnica/PROPUESTA_TECNICA.md` | Propuesta técnica completa: visión, fases, arquitectura, stack justificado, modelo de datos, offline/sync, UX, CI/CD, riesgos, plan, decisiones pendientes |
| `docs/propuesta-tecnica/adr/ADR-001…004` | Decisiones: Next.js 16 base única; Tauri 2 escritorio; offline-first Dexie+SQLite+Repository; Neon+Prisma+pipeline de ingesta |

### 1.6 Decisiones tomadas (pendientes de refrendo del orquestador)

1. **Stack confirmado según requisito:** Next.js 16 + TS estricto, Tailwind CSS 4 + shadcn/ui, Prisma + Neon Free, Vercel Hobby, Tauri 2.0+ (NSIS+MSI, auto-update vía GitHub Releases), Telegram Mini Apps SDK, Dexie.js + patrón Repository para datos locales, GitHub Actions para CI/CD.
2. **Nombre propuesto del producto:** **PreconsNav** (pendiente de aprobación).
3. **Modelo de datos** basado en jerarquía PRECODI/PRECONS con `VersionBase` para diffs (pendiente de revisión del orquestador).
4. **Fases:** F1 web PWA MVP → F2 offline/sync → F3 escritorio → F4 Telegram → F5 valor agregado.

### 1.7 Pendientes para la Sección 2

- [ ] Aprobación (o ajustes) de la propuesta técnica por el orquestador.
- [ ] Aprobación del nombre "PreconsNav" y de la paleta visual (azul industrial + ámbar, modo oscuro).
- [ ] **Orquestador:** descargar de [micons.gob.cu/marco-normativo](https://www.micons.gob.cu/marco-normativo) los PDF de Bases de Costos 2025 PRECONS III (preliminares + sobregrupos) y aportarlos para el seed real.
- [ ] Scaffolding Next.js 16 + TS + Tailwind 4 + shadcn/ui + PWA.
- [ ] Pantalla de bienvenida con efectos de carga + navegador jerárquico con datos demo (jerarquía completa + renglones de las capturas).
- [ ] Flujos CI (`ci.yml`) y deploy Vercel operativos; primer deploy `v0.1.0`.

### 1.8 Registro técnico de la sección

- Commits: `docs(inicial): Sección 1 — lineamientos, investigación y propuesta técnica` (ver CHANGELOG).
- Versión de la app: aún sin código (el versionado comienza en `0.1.0` con el primer build de F1).
- Tokens usados solo para: crear ambos repos y configurar el remoto. Sin despliegues todavía (Vercel se conecta en F1 cuando exista código que desplegar).

---

*Próxima entrada: Sección 2 — Scaffolding y MVP web PWA.*

---

## Sección 2 — Primer MVP funcional (web PWA v0.1.0)

- **Fecha:** 2026-12-02
- **Orquestador:** Reidel Alcantara Castellano
- **Agente de desarrollo:** GLM 5.3 (z.ai)
- **Aportes del orquestador:** 5 primeros listados oficiales PRECONS III en PDF (secciones 01–05) + aprobación del nombre **PreconsNav**.

### 2.1 Ingesta de datos (los 5 PDF oficiales)

- Análisis geométrico de los PDFs (PyMuPDF): texto extraíble, columnas numéricas alineadas a la derecha con bordes x1 estables (Total≈382.5, SinMAT≈424.5, MAT≈463.5, MO≈499.5, EQ≈532.5, Peso≈568.5), jerarquía por longitud de código (2/3/4 = niveles, 5-7 = renglón) y descripciones multilínea.
- Parser por coordenadas (`scripts/ingesta/parsear_precons.py`) con: agrupación de palabras en líneas visuales (cubetas de 2.5 pt), clasificación por zonas horizontales, descarte de encabezados repetidos y validación de invariantes.
- **Resultados (seed v1, `public/data/precons.json`, 444 KB):**
  - Sección 01 (Movimiento de tierra): 9 grupos, 54 subgrupos, **653 renglones**
  - Sección 02 (Cimentaciones especiales): 8 grupos, 31 subgrupos, **172 renglones**
  - Sección 03 (Ladrillos, bloques y paneles): 9 grupos, 52 subgrupos, **490 renglones**
  - Sección 04 (Hormigón fundido in situ): 10 grupos, 59 subgrupos, **217 renglones**
  - Sección 05 (Izaje de prefabricados): 9 grupos, 45 subgrupos, **526 renglones**
  - **TOTAL: 5 sobregrupos, 45 grupos, 241 subgrupos, 2.058 renglones**
- **Validación:** 0 códigos duplicados; 100 % de prefijos jerárquicos correctos; `total = sinMat + mat` en el 100 % de las filas; 19 filas con `sinMat ≠ mo+eq` por redondeo del propio PDF oficial (diferencias ≤ 0.09, valores fuente conservados fielmente); 0 renglones sin unidad de medida.

### 2.2 Aplicación (v0.1.0)

- **Stack:** Next.js 16 (App Router) + TypeScript estricto + Tailwind CSS 4 + Dexie.js (IndexedDB) + Vitest. Sin dependencias externas de UI (componentes propios ligeros, presupuesto de red mínimo para Cuba).
- **Pantallas:** bienvenida animada (métricas de la base + estados de carga con reintento), navegador jerárquico (4 paneles en escritorio / pasos con migas de pan en móvil), búsqueda global offline (código/prefijo/texto, atajo `/`), ficha del renglón (código copiable, costos MAT/MO/EQ/Total/SinMAT, peso, migas navegables), novedades (changelog renderizado), ajustes (estado de la base, versión, conexión, fuente).
- **PWA:** manifest + service worker (estáticos cache-first, páginas network-first con respaldo) + iconos 192/512/favicon generados.
- **Modo oscuro** persistente + detección del sistema; accesibilidad (aria-labels, foco, `prefers-reduced-motion`).

### 2.3 Bugs encontrados y corregidos en la sesión

1. `Table _meta does not exist` — la tabla interna de versión no estaba declarada en el esquema Dexie (v2 añadida; nota: en Dexie `stores({tabla: null})` ELIMINA la tabla, no significa "sin índices").
2. Markdown crudo en Novedades — parser propio mejorado (negritas, enlaces, código inline).
3. Desbordamiento horizontal en 375 px — barra superior móvil compactada + migas con elipsis; verificado `scrollWidth <= clientWidth` en todas las rutas.
4. Estado "Buscando…" potencialmente colgado — descarte de resultados obsoletos por número de serie.

### 2.4 Verificación (evidencia)

- Typecheck: 0 errores. Build de producción: ✓ (7 rutas). Tests Vitest: **6/6**.
- Pruebas funcionales Playwright: carga de base ✓, navegación en cascada ✓ (01 → 011 → 0111), búsqueda "hormigon" → **60 resultados en < 500 ms** ✓, ficha 011111 ✓, overflow horizontal = False en todas las rutas a 375 px ✓.
- Verificación visual con IA (9 capturas, escritorio + móvil): **LISTO PARA DESPLEGAR** (migas con elipsis, tabla alineada, métricas correctas).

### 2.5 Pendientes para la Sección 3

- [ ] Orquestador: enviar las próximas secciones PRECONS III (de 5 en 5) para ampliar la base.
- [ ] Deploy en Vercel (proyecto + secretos + dominio) y verificación del flujo CI → deploy automático.
- [ ] Sincronización inteligente por diffs (API `/api/sync` + `VersionBase` en Neon) — F2.
- [ ] Escritorio Windows (Tauri 2) — F3; Mini App Telegram — F4.

### 2.6 Registro técnico

- Versión: **0.1.0** (SemVer; primer MVP funcional).
- Commits de la sección: `feat(app): MVP v0.1.0 — web PWA con datos de las secciones 01-05`.
- Base: seed v1 (secciones 01–05, 2.058 renglones). El parser queda listo para regenerar el seed con nuevas secciones (bump de `versionBase`).


### 2.7 Correcciones post-push (CI)

- El primer push del MVP activó el CI y este falló en Lint: `eslint.config.mjs` usaba el formato eslintrc heredado (`extends:`) en vez de flat config de ESLint 9, y la regla nueva `react-hooks/set-state-in-effect` marcó 5 `setState` síncronos en efectos.
- Correcciones: config flat correcta (`import next from "eslint-config-next"` + spread del array); reset en cascada del navegador movido al render (patrón de estado previo); debounce del buscador con todo el setState dentro del timeout; tema con `useSyncExternalStore` (sin flash ni setState síncrono); conectividad de Ajustes leída en handler diferido.
- Resultado local: lint 0 errores, typecheck 0, tests 6/6, build ✓, smoke test Playwright completo (carga, navegación en cascada, modo oscuro) con 0 errores JS.
- **Lección registrada (cumplir AGENTS.md §10.2): ejecutar SIEMPRE `npm run lint` localmente antes de cada push, no solo typecheck+build.**


## Sección 4 — Base completa: 10 secciones del PRECONS III (v0.3.0)

*Fecha: 2026-12-03. Origen: el orquestador sube las secciones 06–10 por la vía del repo
(`docs/fuentes/pdf/`) y pide mover `fuentes/` bajo `docs/` para mantener la raíz limpia.*

### 4.1 Reorganización del repo

- `git mv fuentes docs/fuentes` — historial conservado (rename 100 %); rutas actualizadas en `herramientas/ingesta/parsear.py`, `README.md`, `docs/flujos-trabajo/SUBIR-PDFS.md`, `docs/fuentes/README.md` y el test de integridad.
- Commit `8401cc5` — reorganización pura (sin cambios de contenido), para que el historial de la semilla v5 quede limpio.

### 4.2 Ingesta de las secciones 06–10

| Sección | Nombre | Grupos | Sub G. | Renglones | Págs |
|---|---|---:|---:|---:|---:|
| 06 | ELEMENTOS ESTRUCTURALES DE MADERA | 7 | 26 | 245 | 8 |
| 07 | CARPINTERIA EN BLANCO | 7 | 36 | 227 | 9 |
| 08 | ELEMENTOS ESTRUCTURALES DE ACERO | 10 | 50 | 815 | 26 |
| 09 | CONSTRUCCIONES DE TALLER METALICAS O DE OTROS MATERIALES | 10 | 42 | 342 | 13 |
| 10 | TRANSPORTE VERTICAL EN EDIFICIOS | 7 | 39 | 189 | 7 |

- Todas las invariantes en verde a la primera pasada: prefijos jerárquicos, unicidad de códigos, `total = sinMat + mat`, unidad presente.
- Base resultante: **10 secciones · 86 grupos · 434 sub grupos · 3.876 renglones** — seed **v10** (819 KB).

### 4.3 Mejoras al parser (fruto de la inspección de calidad)

1. **Números clasificados por borde derecho**: 9 renglones de la sección 08 tenían el total grande arrancando dentro de la zona de unidad (p. ej. `080569`, total 111.460,88) y quedaban sin costo, con la unidad contaminada (`'t 111,460.88'`). Ahora se casa el x1 del número contra el borde de cada columna; 0 renglones sin costo en las 10 secciones.
2. **Nombres de jerarquía completos**: sobregrupos/grupos/subgrupos pueden extenderse más allá del límite de descripción de los renglones (no tienen columna de unidad). Corrige `015 TERRAPLENES Y PEDRAPLENES (COMPENSADOS Y DE PRESTAMOS)` y el sobregrupo `09 …O DE OTROS MATERIALES.`.
3. Nota de diseño: los "pies de página" (y > 700) de estos listados **contienen renglones reales**; no deben filtrarse (se verificó con 082502/082503).

### 4.4 Verificación (evidencia)

- Inspección de calidad (script `scripts/inspeccion_v10.py`): sobregrupos correctos, muestra aleatoria con costos coherentes, 0 sin costo, unidades limpias (`t`, `u`, `m2`, `m`, `m3`, `pasos`, `kg`, `km`, `100 m`, `10 u`), 0 grupos con paréntesis sin cerrar.
- Tests/typecheck/lint/build: ver Sección 4.6 (se registran tras la ejecución).

### 4.5 Pendientes para la Sección 5

- [ ] Orquestador: secciones restantes del PRECONS III cuando estén disponibles.
- [ ] Sincronización inteligente por diffs (API `/api/sync` + `VersionBase` en Neon) — F2.
- [ ] Escritorio Windows (Tauri 2) — F3; Mini App Telegram — F4.

### 4.6 Registro técnico

- Versión: **0.3.0**. Commits: `8401cc5` (reorganización) + seed v10 con secciones 06–10.
- Base: seed v10 (3.876 renglones). La regla versionBase = número de secciones se mantiene.
- Deploy en Vercel verificado: proyecto `preconsnav` vinculado al repo (producción en `main`), primer despliegue estado **READY**.


## Sección 5 — PRECONS III completo (v15) + rediseño premium (v0.4.0)

*Fecha: 2026-12-03. Origen: el orquestador sube las secciones 11–15 y pide una app
"más premium visualmente, glass, etc." y reporta contraste deficiente en los códigos
de sobregrupos/grupos/subgrupos.*

### 5.1 Ingesta de las secciones 11–15 (cierre del PRECONS III)

| Sección | Nombre | Grupos | Sub G. | Renglones | Págs |
|---|---|---|---:|---:|---:|
| 11 | AISLAMIENTOS | 10 | 43 | 343 | 10 |
| 12 | CUBIERTAS | 10 | 56 | 567 | 16 |
| 13 | REVESTIMIENTOS | 10 | 73 | 668 | 24 |
| 14 | PISOS | 10 | 46 | 271 | 10 |
| 15 | CONDUCTOS TECNOLOG CHIMENEAS Y RECUBRIMIENTOS METALICOS | 5 | 16 | 215 | 6 |

- Invariantes en verde a la primera pasada; inspección de calidad de las 2.107 filas nuevas: **0 sin costo, 0 sin unidad, 0 unidades sospechosas**.
- Base final: **15 secciones · 131 grupos · 670 sub grupos · 5.983 renglones** — seed **v15** (1,25 MB).

### 5.2 Diagnóstico del contraste reportado

Causa raíz: colores fijos de la pa clara usados directamente en componentes **sin variante `dark:`** (verde-800 #166534 sobre superficie oscura #1e293b ≈ **1.9:1**; lo afectado: códigos de la tabla, títulos de paneles, migas, títulos de novedades, chips de ruta). El modo oscuro solo redefinía 5 tokens de superficie, no los de acento.

### 5.3 Rediseño premium (glassmorphism + tokens semánticos)

- **`globals.css`**: nuevo sistema de tokens semánticos con valor claro/oscuro (`--pn-superficie-2/3`, `--pn-acento-texto`, `--pn-codigo-fondo/texto`, `--pn-glass`, `--pn-glass-borde`, `--pn-sombra`/`--pn-sombra-alta`, `--pn-borde-suave`, `--pn-fondo-2`). Fondo ambiental con gradientes radiales verde/ámbar. Utilidades `.pn-glass`, `.pn-sombra`, `.pn-sombra-alta`, `.pn-borde-top` (línea de obra degradada), `.pn-entrar`, `.pn-chip-codigo`, `:focus-visible` consistente, `::selection` de marca.
- **Componentes**: barra superior glass sticky con marca degradada y píldora activa verde; navegador con paneles glass, chip de código `.pn-chip-codigo` (contraste garantizado por tokens), fila activa con barra lateral verde, badge de conteo por panel, tabla con superficies translúcidas y botón "Ver" degradado; bienvenida con logo anillado + reflejo, métricas glass con degradado, badge "Base vN" y CTA degradado; buscador con campo glass y tarjetas de resultado elevables; ficha con cabecera degradada y costos en tarjetas glass (C.D. destacado); ajustes y novedades con secciones glass.
- **Rendimiento y accesibilidad**: sin dependencias nuevas (solo CSS), `backdrop-filter` con prefijo, animaciones bajo `prefers-reduced-motion`, foco visible.

### 5.4 Auditoría de contraste (evidencia)

Script `scripts/auditoria-contraste.js` (+ `auditoria-ficha.js`): mide ratios WCAG reales (colores computados, composición de alfas del glass, parser rgb/color(srgb)/hex). Resultados finales, todo ≥4.5:1 AA:

| Elemento | Claro | Oscuro |
|---|---:|---:|
| Chip código jerarquía | 7.83:1 | 8.84:1 |
| Descripción lista | 17.57:1 | 15.57:1 |
| Título panel | 4.97:1 | 10.06:1 |
| Contador filas | 16.12:1 | 12.37:1 |
| Miga verde / ámbar (ficha) | 8.30 / 6.37:1 | 8.30 / 6.37:1 |
| Código grande (ficha) | 4.97:1 | 10.06:1 |

- Correcciones derivadas de la auditoría: botones blancos sobre verde → gradiente 700/800; miga ámbar 600→800; contador de filas → texto principal.
- Verificación funcional: 11 capturas (escritorio+móvil 375 px, claro+oscuro); navegación por pasos 0→3 en móvil sin overflow; búsqueda "marmol" → 60 resultados.
- Lección: `pkill -f "next start"` no mata al hijo `next-server` (EADDRINUSE al relanzar; matar por `pgrep -f next-server`). Y auditorías de tema: SIEMPRE imprimir el tema activo junto a los ratios (dos corridas idénticas delataron el localStorage persistido).

### 5.5 Pendientes para la Sección 6

- [ ] Sincronización inteligente por diffs (API `/api/sync` + `VersionBase` en Neon) — F2.
- [ ] Escritorio Windows (Tauri 2) — F3; Mini App Telegram — F4.

### 5.6 Registro técnico

- Versión: **0.4.0**. Commits: ingesta v15 + rediseño premium (ver git log).
- Base: seed v15 (5.983 renglones, 15/15 secciones del PRECONS III).


## Sección 6 — Cierre del PRECONS III: las 20 secciones (v0.5.0)

*Fecha: 2026-12-03. Origen: el orquestador sube las secciones 16–20 — el PRECONS III
real tiene 20 secciones, no 15 como creíamos tras la tanda anterior.*

### 6.1 Ingesta de las secciones 16–20 (base completa)

| Sección | Nombre | Grupos | Sub G. | Renglones | Págs |
|---|---|---|---:|---:|---:|
| 16 | CONDUCTOS EXTERIORES | 9 | 39 | 391 | 14 |
| 17 | CONDUCTOS INTERIORES | 10 | 61 | 602 | 21 |
| 18 | OTROS CONDUCTOS TECNOLOGICOS | 10 | 32 | 736 | 23 |
| 19 | EQUIPOS ESTATICOS | 9 | 43 | 1.099 | 32 |
| 20 | MONTAJE DE EQUIPOS DINAMICOS | 8 | 52 | 495 | 16 |

- Ingesta limpia a la primera; inspección de las 3.323 filas nuevas: **0 sin costo, 0 sin unidad, 0 sospechosas** (unidades singulares `m3/m.`, `unidad` verificadas legítimas).
- **Spot-check de exactitud contra el PDF original** (sección 19): 190318 → t, 364.46 (0 MAT + 76.28 MO + 288.18 EQ) y 190320 → t, 1.122,52 — coincidencia literal con las líneas del PDF.
- Base final: **20 secciones · 177 grupos · 897 sub grupos · 9.306 renglones** — seed **v20** (1,92 MB). El PRECONS III queda 100% cubierto.

### 6.2 Textos dinámicos (fin de los conteos hardcodeados)

- `contarBase()` (src/lib/db.ts) ahora devuelve también `secciones` (count de sobre grupos): la bienvenida ("N secciones del PRECONS III") y Ajustes ("N de 20") lo calculan desde la base instalada.
- Bug latente corregido en la bienvenida: el pie mostraba `versionBase` como número de secciones (cierto por casualidad hasta ahora; habría mentido en cuanto divergieran).
- Actualizados a 20 secciones/9.306: buscador (vacío), ficha (no encontrado), Ajustes (fuente de datos, secciones, versión 0.5.0) y **README** (seguía en v0.1.0 con "01–05, 2.058 renglones").

### 6.3 Verificación

- lint 0 errores · tests 6/6 · typecheck OK · build ✓ (474 ms).
- Funcional en producción local: bienvenida muestra **9.306 / 897 / 177 · Base v20 · 20 secciones**; ficha 204711 (sección 20) con ruta 2047, costos y peso correctos.
- CI y deploy verificados tras el push (producción sirve seed v20).

### 6.4 Pendientes para la Sección 7

- [ ] Sincronización inteligente por diffs (API `/api/sync` + `VersionBase` en Neon) — F2.
- [ ] Escritorio Windows (Tauri 2) — F3; Mini App Telegram — F4.

### 6.5 Registro técnico

- Versión: **0.5.0**. Commits: ingesta v20 (datos) + textos dinámicos/README (ver git log).
- Base: seed **v20** — 9.306 renglones, **20/20 secciones del PRECONS III**.
- *Nota posterior (Sección 7): el "cierre del PRECONS III" de esta sección resultó prematuro — siguen publicándose secciones.*


## Sección 7 — Tanda 21–25: el PRECONS III sigue creciendo (v0.6.0)

*Fecha: 2026-12-03. Origen: el orquestador sube las secciones 21–25 y aclara que aún
no es la tanda final ("cuando te pase la final te informaré").*

### 7.1 Ingesta de las secciones 21–25

| Sección | Nombre | Grupos | Sub G. | Renglones | Págs |
|---|---|---|---:|---:|---:|
| 21 | MONTAJE DE MUEBLES, EQUIPOS INSTITUCIONALES Y CORRIENTES DEBILES | 9 | 45 | 430 | 15 |
| 22 | VIALES | 8 | 44 | 237 | 9 |
| 23 | PINTURA | 10 | 39 | 427 | 15 |
| 24 | REVERBERIA | 10 | 24 | 364 | 14 |
| 25 | EQUIPOS BASICOS ELECTRICOS | 8 | 26 | 199 | 9 |

- Ingesta limpia a la primera; inspección de las 1.657 filas nuevas: **0 sin costo, 0 sin unidad** (unidades `100 u`, `100 m`, `10 u` legítimas del PRECONS).
- **Spot-check contra el PDF original** (Reverbería): 242420 → m2, 6.437,45 (6.407,06 MAT + 30,39 MO + 0 EQ) — coincidencia exacta.
- Base: **25 secciones · 222 grupos · 1.075 sub grupos · 10.963 renglones** — seed **v25** (2,27 MB).

### 7.2 Textos a prueba de tandas futuras

- Lección de la tanda anterior: NO declarar "completo/cerrado/N de N" — el número total de secciones no se conoce hasta la tanda final.
- Buscador (vacío) y ficha (no encontrado): texto neutro sin cifras ("las secciones publicadas hasta hoy").
- Ajustes: "N secciones (PRECONS III)" dinámico; la lista de nombres de secciones se actualiza por tanda (único texto que sigue siendo manual).
- README: v0.6.0, 25 secciones / 10.963 renglones.

### 7.3 Verificación

- lint 0 errores · tests 6/6 · typecheck OK · build ✓ (392 ms).
- Funcional: bienvenida **10,963 / 1,075 / 222 · Base v25 · 25 secciones**; ficha 228705 (VIALES: pedestal de acero) con costos y peso correctos.

### 7.4 Pendientes para la Sección 8

- [ ] Sincronización inteligente por diffs (API `/api/sync` + `VersionBase` en Neon) — F2.
- [ ] Escritorio Windows (Tauri 2) — F3; Mini App Telegram — F4.
- [ ] Tanda final de secciones (el orquestador avisará cuál es).

### 7.5 Registro técnico

- Versión: **0.6.0**. Commits: ingesta v25 (datos) + textos neutros/README (ver git log).
- Base: seed **v25** — 10.963 renglones, 25 secciones del PRECONS III (sigue abierto).


## Sección 8 — Tanda 26–35: el PRECONS III llega a 35 secciones (v0.7.0)

*Fecha: 2026-12-03. Origen: el orquestador entrega 10 listados nuevos (secciones 26–35,
la tanda más grande hasta ahora: 140 páginas de PDF), con sus tokens de sección.*

### 8.1 Ingesta de las secciones 26–35

| Sección | Nombre | Grupos | Sub G. | Renglones | Págs |
|---|---|---|---:|---:|---:|
| 26 | EQUIPOS COMPLEMENTARIOS ELECTRICOS Y DE INSTRUMENTACION | 9 | 37 | 241 | 8 |
| 27 | CANALIZACIONES Y SOPORTES | 10 | 53 | 510 | 14 |
| 28 | CABLES ELECTRICOS | 8 | 33 | 474 | 15 |
| 29 | CONEXIONES Y TERMINACIONES | 9 | 38 | 179 | 6 |
| 30 | BARRAS DE ACERO PARA REFUERZO | 6 | 24 | 157 | 5 |
| 31 | ENCOFRADOS, FALSAS OBRAS Y OTROS TRABAJOS | 8 | 41 | 210 | 8 |
| 32 | AREAS VERDES | 3 | 18 | 161 | 5 |
| 33 | AIRE ACONDICIONADO | 7 | 42 | 258 | 8 |
| 34 | TRABAJOS DE REPARACION, RECONSTRUCC. Y MANTENIMIENTO (INDUSTRIA DEL NIQUEL) | 7 | 38 | 888 | 27 |
| 35 | VIAS Y PUENTES FERROVIARIOS | 9 | 38 | 864 | 44 |

- Ingesta limpia a la primera (los 10 PDF traen capa de texto, verificado antes de copiar).
  Inspección de las 3.942 filas nuevas: **0 sin costo, 0 sin unidad, 0 sin MAT/MO/EQ**.
- **Spot-check sistemático**: un renglón al azar por sección nueva, reconstruyendo las 6 columnas
  numéricas desde las coordenadas del PDF y comparando con la base — **10/10 exactos** en
  números y unidad (p. ej. 305119 → t, 503,78 = 237,10 MAT + 266,68 MO; 356404 → m, 8,54 con
  MO 5,31 + EQ 2,54). Las dos discrepancias iniciales eran un bug del script de verificación
  (excluía unidades con dígitos: `m2`, `10 m2`), no del parser.
- **Unidades singulares de Vías y Puentes Ferroviarios** (35): `un carril`, `una traviesa`,
  `una aguja`, `una rana`, `una señal`, `un poste`… verificadas literales contra el listado.
  El propio PDF trunca algunas en su columna de unidad (`una conexio`, `una guardar`,
  `1Paso nivel`, una unidad que es literalmente `1` en 353166) y se respetan tal cual:
  es fiel al documento oficial, igual que la decisión con `m3/m.` en la tanda 16–20.
- Caso límite documentado: 355115 (paso a nivel con KGT V) — el PDF imprime `15,619.3` en la
  columna EQ porque la suya no da para `15,619.36`; el total (15.619,36) sí es completo y la
  invariante total = sinMat + mat pasa.
- Base: **35 secciones · 298 grupos · 1.437 sub grupos · 14.905 renglones** — seed **v35** (3,09 MB).

### 8.2 Textos de la app

- Ajustes: enumeración de secciones ampliada a 35 (era el único texto manual que quedaba);
  "N secciones (PRECONS III)" sigue siendo dinámico desde la base.
- README: v0.7.0, 35 secciones / 14.905 renglones; corregido de paso el comentario obsoleto
  del árbol del repo ("seed secciones 01–10" → "todas las secciones publicadas", estancado desde v10).

### 8.3 Verificación

- lint 0 errores · tests 6/6 · typecheck OK · build ✓.
- CI y deploy verificados tras el push (producción sirve seed v35).

### 8.4 Pendientes para la Sección 9

- [ ] Sincronización inteligente por diffs (API `/api/sync` + `VersionBase` en Neon) — F2.
- [ ] Escritorio Windows (Tauri 2) — F3; Mini App Telegram — F4.
- [ ] Tanda final de secciones (el orquestador avisará cuál es).

### 8.5 Registro técnico

- Versión: **0.7.0**. Commits: ingesta v35 (datos + textos + docs, ver git log).
- Base: seed **v35** — 14.905 renglones, 35 secciones del PRECONS III (sigue abierto).


## Sección 9 — Tanda 42–45: entran las telecomunicaciones (v0.8.0)

*Fecha: 2026-12-03. Origen: el orquestador entrega 4 listados nuevos — las secciones de
telecomunicaciones (42–45) — y aclara que el salto 36–41 es normal: esas secciones no
existen en el listado oficial.*

### 9.1 El salto 36–41: por qué esas secciones no existen

- La numeración del PRECONS III **no es continua**: tras la sección 35 (Vías y Puentes
  Ferroviarios) el listado oficial del MICONS salta directamente a la 42 (Planta Exterior),
  y tras la 45 (Cable Coaxial) el siguiente sobre grupo es el 99 (registro de cierre).
  Lo confirman las capturas de PRECODI analizadas en la Sección 1 (tabla de los 46 sobre
  grupos en `docs/investigacion/ANALISIS_PRECODI.md`): ahí tampoco hay 36–41.
- Consecuencia de versionado: la base pasa de v35 a **v39** (35 + 4 secciones), NO a v45;
  la regla "versionBase = número de secciones cargadas" se mantiene intacta.

### 9.2 Ingesta de las secciones 42–45

| Sección | Nombre | Grupos | Sub G. | Renglones | Págs |
|---|---|---|---|---:|---:|
| 42 | PLANTA EXTERIOR | 7 | 49 | 1.076 | 36 |
| 43 | TELECOMUNICACIONES | 9 | 50 | 478 | 14 |
| 44 | PLANTA EXTERIOR DE RADIOCOMUNICACIONES | 9 | 32 | 307 | 9 |
| 45 | CABLE COAXIAL | 5 | 15 | 81 | 3 |

- Ingesta limpia a la primera (los 4 PDF traen capa de texto, verificado antes de copiar).
  Inspección de las 1.942 filas nuevas: **0 sin costo, 0 sin unidad, 0 sin MAT/MO/EQ**.
  Unidades: `u` (1.745), `m` (170), `km` (13), `100 m` (8, legítima del PRECONS), `kg` (6).
- **Spot-check ampliado**: un renglón al azar por sección (4/4 exactos) más el primer,
  el del medio y el último renglón de cada sección nueva contra la línea cruda del PDF —
  **16/16 literales** en números y unidad (p. ej. 451111 → km, 23.324,51 = 1.095,44 MO +
  22.229,00 EQ; 422458 → 100 m, 5.079,05 = 5.019,99 MAT + 59,06 MO, peso 210).
- Particularidad de la tanda (telecomunicaciones): son mayoritariamente mano de
  obra/equipo de instalación; MAT = 0,00 en 1.933 de las 1.942 filas es literal del
  documento oficial (verificado contra el PDF crudo); solo 9 renglones de la sección 42
  traen materiales y peso.
- **Ajuste de la invariante de descripción del test de integridad**: el umbral era
  "descripción > 3 caracteres", pero el listado oficial trae dos literales de 3
  (428313 `ARO` en la sección 42 y 430108 `DTA` en la 43, ambos verificados contra
  el PDF crudo). Se baja a `>= 3` con comentario en el test; mismo criterio de
  fidelidad al documento oficial de tandas anteriores (unidades truncadas, `m3/m.`, `1`).
- **Errata histórica aclarada (los datos siempre estuvieron bien)**: la tabla de la
  Sección 5.1 y el changelog v0.4.0 consignan "Aislamientos (11): 343 renglones /
  Cubiertas (12): 567", pero el desglose real siempre fue **11 → 708 y 12 → 245**
  (verificado en el `estado.json` del propio commit de la tanda 11–15; los PDF nunca
  cambiaron y el parser tampoco desde v10). El total de esa tanda (2.107) y todas las
  semillas siempre fueron correctos. No se reescribe el registro histórico; queda la
  aclaración aquí.

### 9.3 Textos de la app y documentación

- Ajustes: enumeración de secciones ampliada a 39 (añadidos planta exterior,
  telecomunicaciones, planta exterior de radiocomunicaciones y cable coaxial); el conteo
  "N secciones (PRECONS III)" sigue siendo dinámico desde la base instalada.
- README: v0.8.0, 39 secciones / 16.847 renglones. CHANGELOG: entrada [0.8.0] con el
  hallazgo del salto 36–41 y la aclaración de la errata de la tanda 11–15.

### 9.4 Verificación

- lint 0 errores (1 warning preexistente de `eslint.config.mjs`, ajeno a esta tanda) ·
  tests **6/6** (tras el ajuste del umbral de descripción, ver 9.2) · typecheck OK ·
  build ✓ (7 rutas).

### 9.5 Pendientes para la Sección 10

- [ ] Sincronización inteligente por diffs (API `/api/sync` + `VersionBase` en Neon) — F2.
- [ ] Escritorio Windows (Tauri 2) — F3; Mini App Telegram — F4.
- [ ] Si MICONS publicara más secciones (36–41 u otras), se incorporan con el mismo flujo.

### 9.6 Registro técnico

- Versión: **0.8.0**. Commits: ingesta v39 (datos) + textos/ajustes/docs (ver git log).
- Base: seed **v39** — 16.847 renglones, 39 secciones del PRECONS III (01–35 + 42–45; el
  salto 36–41 es del propio listado oficial).


## Sección 10 — F2 + F3 + F4: sync por diffs, escritorio y Telegram (v0.9.0)

*Fecha: 2026-12-03. Origen: el orquestador pide continuar los tres pendientes de fase —
F2 (sync con Neon/Prisma), F3 (escritorio Tauri) y F4 (Mini App Telegram).*

### 10.1 F2 — Sincronización inteligente por diffs (ADR-005)

**Fuente de verdad en Neon:**
- Proyecto **`preconsnav`** (id `muddy-tooth-58807043`, us-east-1 — mejor ruta para
  Cuba —, PostgreSQL 18, plan Free) creado por API en la org personal "Reidel Alcantara".
  *Hallazgo de API:* para cuentas con organizaciones, POST /v2/projects exige el
  `org_id` **dentro del objeto `project`** del body; ni query param ni body raíz valen.
- **Prisma 7.10.1** (estable; el tag `latest` del CLI apunta a un RC — se fijó la
  estable): esquema `SobreGrupo/Grupo/SubGrupo/Renglon/VersionBase` fiel al dominio
  (mismos nombres de campo que el cliente para aplicar diffs 1:1), con `versionBase`
  y `activo` por registro. Prisma 7 quitó la URL del schema → `prisma.config.ts` con
  `datasource.url` para el CLI; el runtime usa el cliente generado (`src/generated/`,
  recreado por postinstall, jamás en git) con **`PrismaNeonHttp`** (fetch, sin motor
  Rust — el patrón serverless).
- **Seed idempotente** (`herramientas/ingesta/sembrar-neon.mjs`): recorre el historial
  git de la semilla (8 versiones publicadas) y reconstruye la `versionBase` de CADA
  registro (la última versión donde cambió), hace upsert solo de diferencias, tombstone
  de desapariciones y registra cada `VersionBase` (fecha del commit + sha256 del seed).
  Corrida 1: 18.797 upserts (39 · 328 · 1.583 · 16.847 ✓ cuadra con el seed). Corrida 2:
  **0 upserts, 0 bajas, 18.797 intactos** — idempotencia comprobada.

**API de sync (Vercel):**
- `GET /api/meta` → versión vigente + fecha + sha256 + conteos (39 secciones /
  16.847 renglones). `GET /api/sync?desde=N` → upserts (versionBase > N, activos) +
  borrados (tombstones > N). Ambas con CORS abierto (públicas; el escritorio las
  consulta desde otro origen). Las respuestas declaran `s-maxage` en
  `Cache-Control`, aunque Vercel lo normaliza a `max-age=0` en funciones dinámicas
  (ver la nota de producción más abajo).
- **Verificación local** (next start + Neon real): `desde=35` devuelve exactamente la
  tanda 42–45 (4 sg · 30 g · 146 sg2 · **1.942 renglones**, 377 KB, 426083 literal);
  `desde=0` devuelve la base completa (3,55 MB — dentro del límite de 4,5 MB de
  Vercel); `desde=abc` se sanea a 0.
- `DATABASE_URL` (endpoint pooled) cifrada en Vercel para production/preview/development.
- **Verificación en producción** (post-deploy): `/api/meta` y `/api/sync?desde=35`
  exactos (mismos conteos y valores literales), CORS `*` presente, rewrite de
  `/renglon/426083` → 200 y SDK de Telegram en el HTML. *Matiz:* Vercel normaliza la
  cabecera `Cache-Control` de las funciones dinámicas a `max-age=0` (elimina el
  `s-maxage`), así que por ahora cada consulta llega hasta Neon (despertando el
  compute); la caché CDN queda como optimización futura — con el volumen actual de
  consulta el plan Free lo aguanta holgado.

**Cliente:**
- `src/lib/sync.ts`: ciclo meta → diff → **transacción Dexie atómica** (borrados
  hijos→padres, upserts padres→hijos, bump de `_meta.versionBase`), con `esValidoDif`
  (validación de forma antes de tocar nada; 5 tests nuevos, total 11/11). Nunca lanza:
  offline es estado normal ("sin-conexion" silencioso).
- `<Sincronizador/>` en el layout: apertura con red (máx. 1 verificación/hora),
  evento `online`, chequeo cada 24 h, y verificación manual desde Ajustes (evento
  `pn-verificar` + resultado `pn-verificado`). Actualización → toast discreto
  "Base actualizada a la versión N" + recarga suave. Ajustes muestra la última
  verificación y el botón "Buscar actualizaciones".

### 10.2 F4 — Mini App de Telegram (ADR-001: misma base de código)

- SDK oficial `telegram-web-app.js` cargado en el layout (`beforeInteractive`; fuera
  de Telegram es un script inerte). `<PuenteTelegram/>` en el layout: si
  `window.Telegram.WebApp` existe → `ready()`, `expand()`, `disableVerticalSwipes()`,
  el tema sigue al `colorScheme` de Telegram (reusa el mecanismo propio
  `pn-tema`/`pn-tema-cambiado` y oculta el interruptor con `html[data-tg="1"]`
  CSS), y el **botón "atrás" nativo** se muestra en toda pantalla menos la portada
  (→ `router.back()`). Sin initData ni autenticación: consulta anónima (ADR-004).
- **Verificación en navegador con SDK mockeado** (mock local sustituyendo al oficial
  en el build export): `ready/expand/swipes-off/back-show/back-onclick` llamados ✓,
  tema oscuro aplicado por colorScheme ✓, `themeChanged` a claro → `.dark` removida
  tras re-render ✓, toggle oculto ✓, callback del botón atrás navega atrás ✓,
  en la portada el botón se oculta ✓.
- **Pendiente del orquestador:** crear el bot en @BotFather y configurar su botón de
  menú / comando con la URL `https://preconsnav.vercel.app` (la Mini App ya funciona
  al abrirla desde Telegram con esa URL).

### 10.3 F3 — Escritorio Windows (Tauri 2, ADR-002 + ADR-006)

- **Export estático del frontend**: `build:desktop` (`herramientas/ingesta/build-desktop.mjs`,
  multiplataforma) corre `next build` con `NEXT_OUTPUT=export` y esconde `src/app/api`
  como `_api` durante el build (las API son del despliegue web). La ficha pasó a
  `/renglon?codigo=…` (`output: export` no soporta rutas dinámicas); en la web un
  **rewrite** conserva las URLs antiguas `/renglon/230101` (no aplica en export, que no
  soporta rewrites — de ahí el if en next.config.mjs).
- **Scaffold `src-tauri/`**: `tauri.conf.json` (ventana 1200×800, NSIS .exe
  instalación por usuario sin admin + WiX .msi, `createUpdaterArtifacts`),
  `main.rs` con **auto-update silencioso al arrancar** (diálogo nativo "Instalar
  ahora / Más tarde", descarga firmada y reinicio), iconos generados con
  `tauri icon` desde el logo, capabilities mínimas (updater + dialog).
  Desviación ADR-006: los datos del escritorio viven en el **IndexedDB del
  WebView2** (misma Dexie que la web) en vez de SQLite — una sola base de código ya
  probada, sin duplicar la capa de datos.
- **Sync del escritorio**: como el paquete es estático, `src/lib/sync.ts` usa la URL
  absoluta de producción (`https://preconsnav.vercel.app`, detección por
  `__TAURI_INTERNALS__`) → de ahí el CORS de las API.
- **Verificación local del export** (servido estático + navegador): base v39
  instalada desde el seed empaquetado ✓, ficha `/renglon.html?codigo=426083`
  completa ✓, navegación cliente entre pantallas ✓ (RSC `.txt` servidos), puente
  Telegram ✓ (10.2). Nota del entorno: en un servidor de archivos estático los
  pathnames llevan `.html` (artefacto del harness de prueba; en Tauri/Telegram las
  URLs son limpias).
- **Firma del updater**: par de claves minisign generado SIN contraseña; la pública
  vive en `tauri.conf.json`, la privada en el secret
  `TAURI_SIGNING_PRIVATE_KEY` del repo (configurado por API con cifrado
  libsodium). También se configuró `REPO_RELEASES_TOKEN` (PAT para publicar en el
  repo de releases; **pendiente del orquestador**: sustituirlo por un PAT dedicado
  a largo plazo — los tokens de sección se rotan).
- **Flujo "Release Escritorio"** (`.github/workflows/release-desktop.yml`, doc en
  `docs/flujos-trabajo/RELEASE-DESKTOP.md`): windows-latest → npm ci → `npx tauri
  build` (con firma) → checksums SHA-256 → GitHub Release en
  `ReidelAlcantara/preconsnav-releases` (NSIS .exe + .sig + MSI + SHA256SUMS.txt)
  → publica `actualizaciones/latest.json` (manifiesto del updater) en la rama main
  de ese repo. Disparo manual o por tag `v*`. Idempotente (re-ejecutar sube con
  --clobber).

### 10.4 Verificación

- lint 0 errores (warning preexistente del eslint.config) · typecheck OK · tests
  **11/11** · build web ✓ (8 rutas: 5 estáticas + 2 API + ficha) · build:desktop ✓
  (`out/` completo con seed empaquetado).
- (Producción y build de Windows: ver 10.6 tras el push.)

### 10.5 Pendientes para la Sección 11

- [ ] **Orquestador:** crear el bot en BotFather y apuntar la Mini App a
  `https://preconsnav.vercel.app` (F4 ya está lista).
- [ ] **Orquestador:** sustituir el secret `REPO_RELEASES_TOKEN` por un PAT dedicado
  (solo repo de releases, largo plazo) y guardar la clave privada del updater fuera
  del repo.
- [ ] F5+ (valor agregado) cuando el orquestador lo pauta.
- [ ] Si MICONS publicara más secciones, se incorporan con el mismo flujo (el seed
  Neon se actualiza solo con la segunda corrida del script de siembra).

### 10.6 Registro técnico

- Versión: **0.9.0**. Commits: `feat(sync)` F2 · `feat(telegram)` F4 ·
  `feat(escritorio)` F3 · `docs` + bump (ver git log).
- Base: seed v39 sin cambios (16.847 renglones); Neon ya es la fuente de verdad.
- ADRs nuevos: [ADR-005](propuesta-tecnica/adr/ADR-005-sync-neon-prisma-7.md)
  (implementación del sync) y [ADR-006](propuesta-tecnica/adr/ADR-006-escritorio-indexeddb.md)
  (escritorio con IndexedDB del WebView).


## Sección 11 — Preliminares normativos + tema ultrapremium (v0.10.0)

*Fecha: 2026-12-04. Origen: el orquestador reporta dos detalles de la barra superior
(la marca "PreconsNav" con el Nav superpuesto sobre Precons, y el botón de modo
claro/oscuro que no aparece), aporta el documento oficial "PRELIMINARES PRECONS III
2025.pdf" para enriquecer la app, y pide revisar el glassmorphism ("no la aprecio
aún"), incorporar efectos neón y llevar el tema a ultrapremium — sin romper nada
de lo ejecutado.*

### 11.1 Los dos detalles reportados (y una causa raíz inesperada)

- **Marca superpuesta**: el "Nav" llevaba `-ml-1.5` (efecto de ligadura del
  rediseño v0.5) que lo montaba sobre el final de "Precons". Corregido: margen
  normal, degradado en "Nav" intacto, y limpieza de la clase muerta `xs:inline`.
- **Botón de tema invisible**: causa raíz NO era Telegram — era el SDK oficial
  `telegram-web-app.js`, que se ejecuta en CUALQUIER web y crea
  `window.Telegram.WebApp` con `colorScheme: "light"` aunque no estés dentro de
  Telegram. El puente de F4 se activaba en la web normal: ponía `data-tg="1"`
  (que ocultaba el interruptor por CSS) y **pisaba el tema elegido por el
  usuario en cada carga**. Hallazgo empírico: fuera de Telegram el SDK reporta
  `platform: "unknown"`. Corregido con la guarda `dentroDeTelegram()` en ambos
  efectos del puente; además se ELIMINÓ la regla que ocultaba el interruptor
  dentro de Telegram (decisión del orquestador: control manual siempre) y el
  tema elegido persiste entre recargas. Verificado en ambos sentidos: SDK real
  en la web → puente inerte (marca `data-tg` ausente, tema persiste tras
  recarga); mock con `platform: 'android'` → puente activo (back-show/
  back-onclick) e interruptor visible.
- Nota de entorno: el sandbox se recicló antes de esta sección y el repo local
  se perdió; se reclonó desde GitHub (todo estaba empujado) y `.secrets/`
  sobrevivió (incluida la clave privada del updater).

### 11.2 Preliminares normativos (el documento aportado)

**Qué es**: "PRELIMINARES PRECONS III 2025.pdf" (MICONS, 279 páginas) — el texto
normativo preliminar de CADA sección: 1. Campo de aplicación · 2. Índice
(capítulos/subcapítulos) · 3. Trabajos que abarca y conceptos considerados ·
4. Forma de medición · 5. Tablas (algunas). Cubre 38 de las 39 secciones (falta
la 07, ausente del documento). NO es un listado de precios: es la norma de cómo
se miden y aplican los renglones — complemento perfecto para la app.

**Extracción** (`herramientas/ingesta/extraer_preliminares.py`, reproducible):
- Estructura real del PDF descubierta a base de debugging: cada sección tiene
  una página-resumen (listado de epígrafes SIN puntos) justo ANTES de su página
  de título ("SECCIÓN NN" a solas) donde empieza el contenido; la página-resumen
  de la sección siguiente cae AL FINAL del rango de la actual. Por eso se toma
  la PRIMERA aparición de cada epígrafe (la cabecera real) — la heurística
  inversa (última) era la que fallaba.
- El documento alterna erratas ("ABARCA"/"ABARCAN", acentos con/sin, "Capítulo.2"):
  las cabeceras se comparan sin acentos y por prefijo; los epígrafes de
  "TRABAJOS" exigían el prefijo + N opcional (un `\b` tras "ABARCA" reventaba
  con "ABARCAN").
- Nombres canónicos de capítulos desde el ÍNDICE (en FORMA DE MEDICIÓN,
  "Capítulo N - texto" es texto, no título). Definiciones "Término. - texto"
  parseadas como conceptos; si el capítulo no estructura, se conserva el texto
  continuo. Títulos de tablas extraídos (el contenido de varias es imagen en
  el PDF: fuera de alcance, referenciado).
- **Resultado**: `public/data/preliminares.json` (348 KB): 38 secciones, 272
  capítulos, 76 conceptos con definición, forma de medición por capítulo, 5
  índices de tablas. 13 capítulos tienen texto normativo pero ningún grupo
  preciado en la base (el preliminar es más amplio): se conservan (avisos del
  extractor, cubiertos por tests).

**UI** (`src/lib/preliminares.ts` + `src/components/preliminares.tsx`): hoja
overlay de vidrio (Escape/clic-fondo para cerrar, scroll bloqueado, foco
accesible) con campo de aplicación, forma de medición (general + por capítulo)
y conceptos. Entradas: botón 📜 en el panel "Sobre Grupo" del Navegador
(escritorio) y en la fila de migas de pan (móvil — primero se puso en el paso
0, donde no sirve: corregido en la misma tanda), y junto a las migas de la
ficha del renglón. El JSON se pide UNA vez por sesión, solo al abrir la hoja
(nada pesa en el arranque). Decisión: paquete estático con el build (la norma
cambia por edición del PRECONS, no por tanda de datos → NO por el sync de Neon).

### 11.3 Tema ultrapremium (glass + neón de verdad)

- **Por qué "no se apreciaba" el glass**: el vidrio desenfoca LO QUE HAY DETRÁS,
  y el fondo era casi plano (radiales con alfa 0.06-0.07). Ahora hay una
  **capa ambiental fija** (aurora verde/ámbar/teal, alfa 0.07-0.20, animada con
  un solo `pn-deriva` de 34 s — solo transform, GPU) MÁS una **retícula de
  obra** desvanecida (34 px, con máscara radial). El `backdrop-filter` tiene
  algo real que desenfocar.
- **Vidrio** (`.pn-glass`): blur 18 px + saturate 1.6 + filo de luz superior
  (`inset 0 1px 0`) + borde translúcido. **Neón**: utilidades `.pn-neon`
  (botones principales, hover intensifica), `.pn-neon-suave` (chips/estados
  activos), `.pn-brillo` (texto con glow: costos destacados, cifras de la
  bienvenida), `.pn-anillo` (la marca), línea de obra con halo, foco con halo,
  scrollbar con matiz. Modo oscuro más profundo (#0a101f) con aurora más viva.
- **Contención**: `prefers-reduced-motion` apaga deriva/latidos; animaciones
  solo transform/opacity; el neón es box-shadow/text-shadow (barato); contraste
  AA intacto (tokens semánticos sin tocar).

### 11.4 Verificación

- lint 0 errores · typecheck OK · tests **17/17** (6 nuevos del paquete de
  preliminares) · build web ✓ · build:desktop ✓.
- **Visual (capturas en /tmp/render)**: análisis de píxeles (PIL — el modelo de
  esta sesión no lee imágenes): bienvenida clara 210 tonos (fondo rico, no
  plano), oscura 94.6 % píxeles oscuros con aurora, tabla oscura 284 tonos/9.8 %
  verdes (neón visible). DOM computado: marca "PreconsNav" SIN solape
  (`solapan: false`), interruptor de tema visible (`display: block`),
  `backdrop-filter` en la hoja de estilos (el headless sin GPU computa "none",
  pero la regla viaja — en navegadores reales aplica; degradación elegante si
  no), aurora + retícula presentes como `::before/::after` de body, sombras
  neón en botones. Móvil 375 px: sin desborde horizontal en bienvenida,
  navegador, hoja de preliminares y ficha.
- **Flujos**: hoja de preliminares abierta desde Navegador (escritorio y móvil)
  y desde la ficha, con el texto normativo real de la sección 42 verificado
  literal; Escape cierra; tema oscuro persiste tras recarga (bug F4 corregido).
- (Producción y release de escritorio: ver 11.6 tras el push.)

### 11.5 Pendientes para la Sección 12

- [ ] **Orquestador**: crear el bot en BotFather y apuntar la Mini App a
  `https://preconsnav.vercel.app` (F4 ya está lista y el bug del SDK está
  corregido).
- [ ] **Orquestador**: sustituir `REPO_RELEASES_TOKEN` por un PAT dedicado y
  guardar la clave privada del updater fuera del repo.
- [ ] F5+ (valor agregado) cuando el orquestador lo pauta.
- [ ] Si MICONS publicara más secciones, mismo flujo de ingesta; para nuevas
  EDICIONES del PRECONS, el extractor de preliminares se re-ejecuta con el PDF
  nuevo y bump de `version` del paquete.

### 11.6 Registro técnico

- Versión: **0.10.0**. Commits: `fix(telegram)` (guarda platform) ·
  `feat(preliminares)` (extractor + paquete + hoja + entradas + tests) ·
  `feat(ui)` (ultrapremium glass/neón + marca + interruptor) · `docs` + bump.
- Base: seed v39 sin cambios; preliminares v1 (paquete estático).
- Sin ADR nuevo: decisiones de esta sección documentadas aquí (paquete estático
  para la norma vs sync Neon; guarda `platform` del SDK).


## Sección 12 — Diálogo de actualización + CI sin el PAT del orquestador (v0.11.0)

*Fecha: 2026-12-04. Origen: dos encargos del orquestador — (1) sustituir
REPO_RELEASES_TOKEN por una credencial dedicada y guardar la clave privada del
updater fuera del repo; (2) implementar un diálogo moderno e informativo de
actualización que aparezca con cada versión nueva y que, al presionar
"Actualizar", cargue las nuevas implementaciones.*

### 12.1 La clave privada del updater fuera del repo

- **Hallazgo**: `.secrets/` (la clave minisign del updater + los tokens de
  GitHub/Neon/Vercel) estaba BAJO SEGUIMIENTO del repo del workspace — el
  sandbox auto-commitea el workspace, y los commits iniciales ya la contenían.
  Nunca estuvo en el repo preconsnav (verificado con `git log --all` sobre
  `*tauri-updater*`), y el repo del workspace NO tiene remotos: nada salió
  del sandbox. Aun así: `git rm --cached .secrets` + `.gitignore` + **purga
  del historial** (`git filter-branch` + `reflog expire` + `gc --prune=now`):
  `git log --all -- .secrets` queda en 0 commits.
- Copias vivas de la clave minisign: el GitHub secret
  `TAURI_SIGNING_PRIVATE_KEY` (solo-escritura, lo usa el CI) y la copia local
  `.secrets/tauri-updater.key` (fuera de todo repo, 0600). IMPORTANTE: si el
  sandbox se perdiera, la clave quedaría SOLO en el secret ilegible de GitHub
  — una clave nueva rompería las actualizaciones de las apps ya instaladas
  (la pública viaja dentro de cada build). El orquestador debe guardar una
  copia personal (ver informe final).

### 12.2 REPO_RELEASES_TOKEN → credencial dedicada (decisión de diseño)

Un PAT dedicado no se puede crear por API (GitHub exige el flujo de la
interfaz web). En su lugar, el objetivo de seguridad se cumple con una
credencial MÁS estrecha que un PAT, 100 % automatizable:

- **Deploy key SSH ed25519** con acceso de escritura SOLO en
  `preconsnav-releases` (creada por API, secret `DEPLOY_KEY_RELEASES` en el
  repo principal; su privada vive en `.secrets/deploy-releases`). Una deploy
  key no puede leer el código del repo principal, tocar secrets ni nada más.
- **Flujo**: el workflow "Release Escritorio" construye/firma/checksumea como
  siempre y empuja la rama huérfana `entrega` (exe, msi, SHA256SUMS,
  notas.txt, latest.json, version.txt) al repo de releases con la deploy
  key. Allí, el workflow nuevo **"Publicar Release"** (vive en ese repo, su
  copia canónica en `herramientas/ci/publicar-release.yml`) se dispara por
  el push y publica TODO con SU PROPIO GITHUB_TOKEN: crea la GitHub Release
  vX, sube los artefactos, copia `actualizaciones/latest.json` a main y
  borra la rama de entrega. Sin PAT en ningún sitio; idempotente (re-lanzar
  "Release Escritorio" re-empuja la entrega).
- `REPO_RELEASES_TOKEN` **borrado** de los secrets (el orquestador debería
  revocar ese PAT en GitHub: ya no lo usa nada).

### 12.3 El diálogo de actualización (web y escritorio)

- **Detección**: al abrir (retardo suave de 2,5 s), al recuperar la conexión,
  cada hora, al botón de Ajustes y —en escritorio— con el chequeo silencioso
  de Tauri al arrancar (evento `pn-actualizacion-disponible`). Web:
  `public/version.json` (estático por deploy) vs la versión de la build
  (`VERSION_APP`, importada de package.json — sin lugares que desincronizar).
  Escritorio: comandos Rust `comprobar_actualizacion` /
  `instalar_actualizacion` (firma minisign verificada contra la pública de
  tauri.conf.json, igual que siempre).
- **El diálogo** (`src/components/dialogo-actualizacion.tsx`): vidrio + neón
  (la misma identidad de la app), versión, fecha, "tienes la vX" y las
  novedades reales (viñetas del CHANGELOG, máx. 6, con line-clamp). Botones
  "Actualizar ahora" / "Más tarde" (pospone ESA versión; la siguiente vuelve
  a avisar). En escritorio: barra de progreso en MB durante la descarga
  (eventos `pn-actualizacion-progreso`), "Instalando y reiniciando…" al
  terminar y reinicio automático; con estado de error + Reintentar. Escape =
  "Más tarde". Demo para ver el diseño: `?probar-actualizacion`.
- **Notas idénticas en los tres canales**: `herramientas/ingesta/generar-version.mjs`
  extrae las viñetas del CHANGELOG y produce `public/version.json` (web), el
  cuerpo de la release (`--notas-escritorio`) y `latest.json` completo
  (`--latest --sig … --exe …`, campo `notes` que lee el updater). Tests de
  sincronía (22/22 en total).
- **Escritorio sin diálogo nativo**: fuera `tauri-plugin-dialog` y el
  `blocking_show` de main.rs; la MISMA UI de la web sirve en el WebView
  (ADR-001). Ajustes gana "Versión de la app" y el botón ahora comprueba la
  base Y la app (mensajes separados: "última versión publicada (v39)" /
  "App al día (v0.11.0)").

### 12.4 Verificación

- lint 0 errores (1 aviso previo) · typecheck OK · tests **22/22** · build
  web ✓ · export de escritorio ✓ (con `version.json` y `preliminares.json`).
- **Flujos en navegador local**: diálogo visible con versión/notas/botones;
  "Más tarde" cierra y persiste la posposición; la comprobación manual
  reabre; "Actualizar ahora" recarga la app (SW red-primero → build nuevo);
  Ajustes muestra ambas versiones y el doble mensaje de verificación. Móvil
  375 px: diálogo sin desborde horizontal (panel 343 px). Capturas claro
  (238 tonos), oscuro (96,9 % píxeles oscuros con halo) y móvil analizadas.
- **Nota de proceso**: al ejecutar `build:desktop` DESPUÉS del build web, el
  modo export sobrescribe `.next` y `next start` se queda sin rutas de API
  (404 en /api/meta): detectado y corregido reconstruyendo la web — nunca
  fue un bug del código (producción siempre verificó /api/meta).
- La release v0.11.0 es la PRIMERA que publica el nuevo pipeline (ver 12.6).

### 12.5 Pendientes para la Sección 13

- [ ] **Orquestador**: revocar el PAT antiguo de GitHub si no lo usa en otra
  cosa (REPO_RELEASES_TOKEN ya no existe; el flujo usa deploy key +
  GITHUB_TOKEN).
- [ ] **Orquestador**: crear el bot en BotFather (F4 sigue lista).
- [ ] **Orquestador**: guardar copia personal de `.secrets/` (sobre todo
  `tauri-updater.key` y `deploy-releases`) fuera del sandbox.

### 12.6 Registro técnico

- Versión: **0.11.0**. Commits: `feat(actualizacion)` (diálogo + lib + Rust
  + ajustes + tests + generador) · `feat(ci)` (pipeline con deploy key) ·
  `docs` (biblia + README). Base: seed v39 sin cambios.
- Secrets del repo principal ahora: `DEPLOY_KEY_RELEASES`,
  `TAURI_SIGNING_PRIVATE_KEY`, `VERCEL_*` (ninguna credencial del
  orquestador).
- Sin ADR nuevo: la decisión (deploy key + GITHUB_TOKEN en vez de PAT
  dedicado) queda documentada aquí con su motivo (los PAT no se pueden
  crear por API).

### 12.7 Ajustes durante el primer despliegue del pipeline (registro honesto)

El primer ciclo v0.11.0 destapó dos cosas que ningún test local podía
atrapar, ambas corregidas en la misma tanda:

1. **GitHub NO dispara workflows en pushes hechos con deploy key** (limitación
   documentada): el push de la rama entrega llegó perfecto, pero el workflow
   "Publicar Release" no se disparó. Solución sin PAT: el workflow añadió
   `schedule: */5 * * * *` + `workflow_dispatch`; el cron comprueba con un
   `git ls-remote --exit-code` si quedó una entrega pendiente (job "pendiente"
   de ~15 s) y solo entonces publica. El push sigue declarado por si GitHub
   cambia la limitación (sería disparo instantáneo). Retraso práctico ≤5 min
   tras una build de ~7 min — irrelevante para releases de escritorio.
2. **`git checkout -B main` reemplaza el árbol de trabajo**: el paso del
   manifiesto intentaba `cp latest.json` DESPUÉS de cambiar a main y el
   archivo ya no existía. Resguardo en `$RUNNER_TEMP` antes del checkout.

Resultado verificado: release v0.11.0 con las notas reales del CHANGELOG,
instaladores (exe 3,0 MB / msi 3,8 MB) + SHA256SUMS, `latest.json` en main
con `notes` y firma, rama entrega limpiada, y CERO PAT del orquestador en
todo el flujo. La cadena de auto-actualización: los equipos con v0.10.0 ven
la 0.11.0 con el diálogo nativo (el de esa versión); desde la 0.11.0 el
diálogo es el nuevo, con las novedades y el progreso de descarga.
