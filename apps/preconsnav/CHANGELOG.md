# Changelog

Todos los cambios notables de este proyecto se documentarán en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-2.1.0/),
y este proyecto se adhiere a [SemVer](https://semver.org/lang/es/).

## [0.12.0] — 2026-12-18 · Botón «Panel» para volver a la suite

### Añadido

- **Botón «Panel» en la barra superior cuando el módulo vive dentro de la plataforma**: en ConstrucHub Suite el usuario entra al navegador del PRECONS desde el conmutador de módulos y hasta hoy solo podía volver con el botón del navegador. Ahora la barra muestra junto al interruptor de tema un botón «Panel» (icono 🎛️, solo icono en pantallas pequeñas) que regresa al panel principal de la suite en un clic, con la sesión de plataforma intacta.
- **El mismo nombre accesible en toda la suite**: el botón se anuncia como «Volver al panel de la suite» igual que los de Control de Obra y ConstrucHub — el usuario no re-aprende la vuelta al pasar de un módulo a otro, y el e2e de la plataforma cubre el flujo completo en los tres.
- **El despliegue propio de PreconsNav no cambia en absoluto**: el botón solo existe montado en el shell (la base de montaje no es vacía); servida en su propio dominio, la app no tiene ningún panel al que volver y la barra queda exactamente igual que antes.
## [0.11.0] — 2026-12-04 · Sección 12: diálogo de actualización + CI sin PAT del orquestador

### Añadido

- **Diálogo de actualización moderno e informativo (web y escritorio)**: cuando se publica una nueva versión, la app lo detecta al abrirse, al recuperar la conexión y cada hora, y muestra un diálogo de vidrio con la versión, la fecha y las novedades de esa versión (viñetas del CHANGELOG). Al presionar **Actualizar ahora** la app carga la nueva versión: en la web recarga con el service worker comprobado; en escritorio descarga el instalador firmado con barra de progreso en MB, lo instala y se reinicia. "Más tarde" pospone la notificación para esa versión (sin repetir hasta la siguiente). Verificación manual desde Ajustes → "Buscar actualizaciones" (comprueba la base de datos Y la app). Demo del diálogo con `?probar-actualizacion` en la URL.
- **Notas de versión en todas partes**: nuevo `public/version.json` (el que consulta la web) generado por `herramientas/ingesta/generar-version.mjs` desde package.json + CHANGELOG — el mismo extractor alimenta la web, el cuerpo de la release de GitHub y el manifiesto del auto-updater (`notes` en latest.json): notas idénticas en los tres canales, imposibles de desincronizar (test de integridad incluido).
- **Actualización de escritorio rediseñada**: el chequeo pasa de diálogo nativo de Windows a la MISMA interfaz de vidrio de la web; comandos Rust `comprobar_actualizacion` e `instalar_actualizacion` con progreso emitido por eventos, firma minisign verificada igual que antes.

### Corregido

- **El PAT del orquestador ya no vive en CI**: `REPO_RELEASES_TOKEN` (el token principal) se eliminó de los secrets. La publicación de releases usa ahora una **deploy key SSH dedicada** (solo el repo de releases) + el workflow "Publicar Release" en el repo de releases con SU propio GITHUB_TOKEN: el repo principal empuja los artefactos a la rama `entrega` y ese workflow crea la release y publica `actualizaciones/latest.json`.
- **La clave privada del updater salió del repositorio**: `.secrets/` (que la contiene junto a los tokens) dejó de estar bajo seguimiento de git y se purgó de todo el historial (untrack + filter-branch + gc). Nunca estuvo en el repo de la app; ahora tampoco en el del workspace.

## [0.10.0] — 2026-12-04 · Sección 11: preliminares normativos + tema ultrapremium

### Añadido

- **Preliminares de cada sección (texto normativo del PRECONS III)**: nuevo paquete `public/data/preliminares.json` (348 KB, 38 secciones — todas menos la 07, ausente del documento oficial) extraído del documento "Preliminares PRECONS III 2025" (279 páginas, MICONS) con el extractor reproducible `herramientas/ingesta/extraer_preliminares.py`: campo de aplicación, **forma de medición por capítulo**, conceptos con definición (76 en total) y títulos de las tablas normativas. Nueva **hoja de preliminares** (overlay de vidrio) accesible desde el Navegador (botón 📜 junto a la sección) y desde la ficha del renglón; el JSON se descarga una sola vez por sesión, solo al abrir la hoja. Tests de integridad del paquete (total 17/17). Los capítulos sin grupo preciado en la base se conservan (el preliminar es más amplio que el listado de precios).
- **Tema ultrapremium con glass y neón de verdad**: capa ambiental fija (aurora verde/ámbar que respira lentamente — es lo que el vidrio desenfoca; sin ella el glassmorphism era invisible) + retícula de obra desvanecida, vidrio con filo de luz superior, utilidades neón (`.pn-neon`, `.pn-neon-suave`, `.pn-brillo`, `.pn-anillo`) aplicadas a botones principales, estados activos, la marca y los costos destacados; foco con halo, scrollbar con matiz de marca y modo oscuro más profundo. Todo con `prefers-reduced-motion` respetado y animaciones solo de transform/opacity.

### Corregido

- **La marca "PreconsNav" ya no se superpone** (el "Nav" llevaba un margen negativo de ligadura que lo montaba sobre "Precons").
- **El botón de modo claro/oscuro desaparecía** — causa raíz: el SDK oficial de Telegram se ejecuta en cualquier web y crea `window.Telegram.WebApp` con `colorScheme: "light"` aunque no estés en Telegram, así que el puente de F4 se activaba en la web normal: ocultaba el interruptor (regla `data-tg`) y **pisaba el tema del usuario en cada carga**. Ahora el puente solo actúa con `platform` real (dentro de Telegram), el interruptor está SIEMPRE visible (también dentro de Telegram, por decisión del orquestador) y el tema elegido persiste entre recargas. Verificado con SDK real (inerte fuera) y con mock (activo dentro).
- En móvil, el botón de preliminares queda en la fila de migas de pan (visible siempre que hay sección seleccionada, en lugar de solo en el primer paso).

## [0.9.0] — 2026-12-03 · Sección 10: F2 (sync por diffs) + F4 (Telegram) + F3 (escritorio Tauri)

### Añadido

- **F2 — Sincronización inteligente por diffs (ADR-005)**: Neon PostgreSQL es ahora la fuente de verdad de la base PRECONS III. Proyecto `preconsnav` (us-east-1, PG 18) con Prisma 7 (driver HTTP de Neon, sin motor Rust en runtime) y esquema `SobreGrupo/Grupo/SubGrupo/Renglon/VersionBase`; cada registro lleva su `versionBase` (reconstruida desde el historial git de la semilla por `herramientas/ingesta/sembrar-neon.mjs`, seed idempotente verificado en 2 corridas) y `activo` (tombstone). Nuevas API: `GET /api/meta` (versión vigente + conteos) y `GET /api/sync?desde=N` (delta exacto hasta la vigente; un cliente en v35 recibe solo la tanda 42–45: 1.942 renglones / 377 KB), ambas con CORS abierto (las respuestas declaran s-maxage aunque Vercel lo normaliza en funciones dinámicas). El cliente (web y escritorio) verifica novedades al abrir con red (máx. 1/hora), con el evento `online`, cada 24 h y manualmente desde Ajustes; aplica el diff en una transacción Dexie atómica con toast discreto y recarga suave. `DATABASE_URL` cifrada en Vercel.
- **F4 — Mini App de Telegram (ADR-001, misma base de código)**: puente con el SDK oficial `telegram-web-app.js`. Dentro de Telegram la app hace `ready()/expand()`, evita el cierre accidental por deslizamiento, **el tema claro/oscuro sigue al del usuario de Telegram** (el interruptor propio se oculta), y funciona el **botón "atrás" nativo** en todas las pantallas menos la bienvenida. Fuera de Telegram no cambia absolutamente nada. Falta el paso del orquestador: crear el bot en BotFather y apuntar su botón de menú a `https://preconsnav.vercel.app`.
- **F3 — Escritorio Windows (Tauri 2, ADR-002/ADR-006)**: scaffold completo `src-tauri/` con ventana nativa, auto-actualización contra GitHub Releases (comprobación silenciosa al arrancar + diálogo nativo; claves minisign generadas, la pública en `tauri.conf.json`), instaladores NSIS (.exe, instalación por usuario) y WiX (.msi), y workflow **"Release Escritorio"** que construye en `windows-latest`, firma el updater, calcula SHA-256 y publica todo (incluido `actualizaciones/latest.json` para el auto-updater) en el repo público de releases. La ficha del renglón pasa a `/renglon?codigo=…` para soportar el export estático (en la web, un rewrite conserva las URLs antiguas `/renglon/230101`). El escritorio sincroniza datos por diffs contra la web de producción con CORS (ADR-006).

### Corregido

- ESLint ya no marca avisos por el cliente Prisma generado (`src/generated/**` excluido; se recrea en cada build vía postinstall).
- El `.gitignore` cubre el cliente generado (`src/generated/`), ya previsto para `src-tauri/target/`.

## [0.8.0] — 2026-12-03 · Sección 9: tanda 42–45 — entran las telecomunicaciones (39 secciones)

### Añadido

- **Secciones 42–45**: Planta Exterior (42, 1.076 renglones), Telecomunicaciones (43, 478), Planta Exterior de Radiocomunicaciones (44, 307) y Cable Coaxial (45, 81). La base pasa de 14.905 a **16.847 renglones** (328 grupos, 1.583 sub grupos) — **seed v39**. Verificación: 0 filas sin costo/unidad + spot-check literal contra el PDF (un renglón al azar por sección más primero/medio/último de cada una — 16/16 exactos en números y unidad).
- **Aclarado el salto 36–41**: la numeración del PRECONS III no es continua; tras la sección 35 (Vías y Puentes Ferroviarios) el listado oficial del MICONS salta directamente a la 42 (Planta Exterior), y tras la 45 sigue el registro de cierre (99). Las secciones 36–41 no existen en el listado oficial (coincide con las capturas de PRECODI de la investigación inicial). Por eso la versión de la base es **v39** y no v45: la regla "versión = número de secciones cargadas" se mantiene.
- Particularidad de la tanda: son secciones de instalación (telecomunicaciones) mayormente de mano de obra/equipo; MAT = 0,00 en 1.933 de las 1.942 filas nuevas es literal del documento oficial (verificado contra el PDF crudo); solo 9 renglones de la sección 42 traen materiales y peso (p. ej. 422458 → 100 m, total 5.079,05 = 5.019,99 MAT + 59,06 MO).

### Corregido

- Test de integridad: el umbral de longitud de descripción (> 3 caracteres) excluía dos descripciones literales de 3 del listado oficial (428313 "ARO" en la sección 42 y 430108 "DTA" en la 43, ambas verificadas contra el PDF crudo); ahora es ≥ 3, con comentario que lo justifica.
- Aclarada una errata histórica de los registros (sin impacto en los datos, que siempre estuvieron bien): la tabla de la tanda 11–15 en la biblia y este changelog (v0.4.0) consignaban "Aislamientos 343 / Cubiertas 567" renglones; el desglose real siempre fue 708 y 245 (el total de la tanda, 2.107, y todas las semillas siempre fueron correctos).

## [0.7.0] — 2026-12-03 · Sección 8: tanda 26–35 — la base llega a 35 secciones

### Añadido

- **Secciones 26–35**: Equipos Complementarios Eléctricos y de Instrumentación (26, 241 renglones), Canalizaciones y Soportes (27, 510), Cables Eléctricos (28, 474), Conexiones y Terminaciones (29, 179), Barras de Acero para Refuerzo (30, 157), Encofrados, Falsas Obras y Otros Trabajos (31, 210), Áreas Verdes (32, 161), Aire Acondicionado (33, 258), Trabajos de Reparación, Reconstrucción y Mantenimiento de la Industria del Níquel (34, 888) y Vías y Puentes Ferroviarios (35, 864). La base pasa de 10.963 a **14.905 renglones** (298 grupos, 1.437 sub grupos) — **seed v35**. Verificación: 0 filas sin costo/unidad + spot-check exacto contra el PDF en las 10 secciones nuevas (números y unidades).
- Unidades singulares de Vías y Puentes Ferroviarios (`un carril`, `una aguja`, `una rana`, `una traviesa`) verificadas literales contra el listado original; el propio PDF trunca algunas en su columna de unidad (`una conexio…`, `1Paso nivel`) y se respetan tal cual.

## [0.6.0] — 2026-12-03 · Sección 7: el PRECONS III sigue — tanda 21–25 (25 secciones)

### Añadido

- **Secciones 21–25**: Montaje de Muebles, Equipos Institucionales y Corrientes Débiles (21, 430 renglones), Viales (22, 237), Pinturas (23, 427), Reverbería (24, 364) y Equipos Básicos Eléctricos (25, 199). La base pasa de 9.306 a **10.963 renglones** (222 grupos, 1.075 sub grupos) — **seed v25**. Verificación: 0 filas sin costo/unidad + spot-check exacto contra el PDF (242420).
- **Textos a prueba de tandas futuras**: buscador y ficha ya no citan cifras de la base (texto neutro "las secciones publicadas hasta hoy"); Ajustes muestra "N secciones (PRECONS III)" calculado desde la base instalada. El PRECONS III no está cerrado: habrá más secciones.

### Corregido

- Retiradas todas las menciones de "completo/20 de 20/cerrado" añadidas en 0.5.0 (la afirmación de "PRECONS III completo" de esa versión era prematura).

## [0.5.0] — 2026-12-03 · Sección 6: PRECONS III cerrado — las 20 secciones completas

### Añadido

- **Últimas 5 secciones → base completa del PRECONS III (20/20)**: Conductos Exteriores (16, 391 renglones), Conductos Interiores (17, 602), Otros Conductos Tecnológicos (18, 736), Equipos Estáticos (19, 1.099) y Montaje de Equipos Dinámicos (20, 495). La base pasa de 5.983 a **9.306 renglones** (177 grupos, 897 sub grupos) — **seed v20**. Verificación: 0 filas sin costo/unidad + spot-check exacto contra el PDF (190318, 190320).
- **Conteo de secciones dinámico** en la app: `contarBase()` ahora devuelve también `secciones` (sobre grupos instalados); la bienvenida y Ajustes muestran "20 secciones del PRECONS III" / "20 de 20" calculados desde la base local, sin textos hardcodeados que envejecen.

### Corregido

- Textos que decían "15 secciones" (buscador, ficha, ajustes) → 20; el README seguía en v0.1.0 con "secciones 01–05, 2.058 renglones" → actualizado a v0.5.0 con las cifras reales.
- Bug latente en la bienvenida: el badge mostraba la versión de la base como número de secciones ("Base v20 · 20 secciones" era una coincidencia; con versiones ≠ secciones habría mentido).

## [0.4.0] — 2026-12-03 · Sección 5: PRECONS III completo (15 secciones) + rediseño premium

### Añadido

- **Las 15 secciones del PRECONS III completan la base**: Aislamientos (11, 343 renglones), Cubiertas (12, 567), Revestimientos (13, 668), Pisos (14, 271) y Conductos Tecnológicos, Chimeneas y Recubrimientos Metálicos (15, 215). La base pasa de 3.876 a **5.983 renglones** (131 grupos, 670 sub grupos) — **seed v15**.
- **Rediseño visual premium** de toda la app:
  - **Glassmorphism**: barra superior, paneles del navegador, tarjetas de resultados, buscador y ficha con superficies translúcidas (`backdrop-blur`), bordes de luz y sombras suaves en dos niveles.
  - **Fondo ambiental** con gradientes radiales verdes y ámbar (matiz de obra) en ambos temas.
  - **Detalles premium**: borde superior degradado "línea de obra" en tarjetas clave, badges de conteo en los paneles, logo con reflejo de luz y anillo, títulos con degradado, micro-interacciones (elevación al hover, flecha que avanza, estados activos con barra lateral).
  - **Nuevas animaciones** de entrada (`pn-entrar`) respetando `prefers-reduced-motion`.

### Corregido

- **Contraste de los códigos de la jerarquía** (el reporte del orquestador): en modo oscuro los códigos y títulos usaban verdes fijos pensados para fondo claro (≈1.9:1 sobre superficie oscura). Nuevo sistema de **tokens semánticos** (`--pn-codigo-fondo/texto`, `--pn-acento-texto`, superficies 2/3) con valores por tema: los chips de código pasan a **7.8:1 (claro) / 8.8:1 (oscuro)**, y toda la UI quedó ≥4.5:1 WCAG AA — verificado con auditoría programática de ratios reales en ambas pantallas principales y ambos temas.
- Botones con texto blanco sobre verde: gradiente oscurecido a verde-700/800 (3.3 → 5.1:1).
- Miga ámbar del subgrupo: texto ámbar-600 → ámbar-800 (2.9 → 6.4:1).
- Sugerencia del buscador apuntaba al código 230101 (inexistente) → 040101.
- Textos desactualizados: "secciones 01–05" → 15 secciones en buscador, ficha y ajustes; versión en Acerca de.

## [0.3.0] — 2026-12-03 · Sección 4: Base completa de las 10 secciones del PRECONS III

### Añadido

- **Cinco secciones nuevas del PRECONS III** en la base: Madera (06, 245 renglones), Carpintería en Blanco (07, 227), Acero (08, 815), Construcciones de Taller Metálicas (09, 342) y Transporte Vertical en Edificios (10, 189). La base pasa de 2.058 a **3.876 renglones** (86 grupos, 434 sub grupos) en las 10 secciones — **seed v10**.
- Los 5 PDF nuevos quedan versionados en `docs/fuentes/pdf/` con su sha256 en `docs/fuentes/estado.json`.

### Cambiado

- **`fuentes/` se muda a `docs/fuentes/`** a petición del orquestador: la raíz del repo queda solo con código y configuración; `git mv` conserva el historial.
- Parser más robusto con dos correcciones detectadas por inspección de calidad:
  - Los números se clasifican por su **borde derecho** contra las columnas de costos (algunos totales grandes de la sección 08 arrancaban dentro de la zona de unidad y dejaban 9 renglones sin costo, p. ej. `080569` con total 111.460,88); ahora 0 renglones sin costo en las 10 secciones.
  - Los nombres de **sobregrupos/grupos/subgrupos se capturan completos** aunque se extiendan más allá del límite de la zona de descripción de los renglones (corrige `015 TERRAPLENES Y PEDRAPLENES (COMPENSADOS Y DE PRESTAMOS)` y `09 …O DE OTROS MATERIALES.`).

## [0.2.0] — 2026-12-03 · Sección 3: Los PDFs entran por el repo

### Añadido

- **Carpeta `fuentes/pdf/`** en el repo: depósito oficial de los listados PRECONS III. Los 5 PDF oficiales (secciones 01–05) quedan versionados en git, con trazabilidad por sha256 en `fuentes/estado.json`.
- **Herramienta de ingesta dentro del repo** (`herramientas/ingesta/parsear.py`): descubre automáticamente todos los PDF de la carpeta, extrae la jerarquía completa (Sobre Grupo → Grupo → Sub Grupo → Renglón) con el parser por coordenadas validado en la Sección 2, y valida las invariantes del dominio (prefijos, unicidad, `total = sinMat + mat`, unidad presente) antes de tocar la base.
- **Regla de versionado por secciones**: la versión de la base = número de secciones cargadas (5 → v5, 10 → v10). Los dispositivos detectan el cambio de `versionBase` y se actualizan solos.
- **Guía de subida** (`docs/flujos-trabajo/SUBIR-PDFS.md`): pasos exactos para entregar nuevos PDFs desde la web de GitHub (ordenador o móvil), convención de nombres y qué no subir.

### Cambiado

- El seed `public/data/precons.json` pasa a v5 (antes v1): mismos 2.058 renglones, nueva regla de versionado.
- El test de integridad ahora verifica que `versionBase` coincide con el número de secciones en lugar de esperar una lista fija (01–05).

## [0.1.0] — 2026-12-02 · Sección 2: Primer MVP funcional (web PWA)

### Añadido

- **Aplicación web PreconsNav v0.1.0** (Next.js 16 App Router + TypeScript estricto + Tailwind CSS 4):
  - **Pantalla de bienvenida** moderna con efectos de carga animados (logo con latido, barra de progreso, métricas de la base: renglones / sub grupos / grupos) y estado de preparación de la base local.
  - **Navegador jerárquico** con el concepto PRECODI modernizado: 4 paneles en cascada en escritorio (Sobre Grupo → Grupo → Sub Grupo → Renglones) y navegación por pasos con migas de pan en móvil.
  - **Tabla de renglones** con las columnas del listado oficial: Código, Descripción, u/m, C. Directo, MAT, MO, EQ.
  - **Búsqueda global offline** por código exacto/prefijo (2, 23, 2301, 230101) o texto de la descripción, con resultados enriquecidos con la ruta jerárquica; atajo de teclado `/`.
  - **Ficha del renglón** con código copiable, unidad de medida, desglose de costos (C. Directo, MAT, MO, EQ, Sin MAT), peso y migas de pan jerárquicas.
  - **Pantalla Novedades**: changelog del proyecto renderizado dentro de la app (enlazado desde el menú).
  - **Pantalla Ajustes**: estado de la base local (versión, conteos, secciones), indicador de conexión, fuente de datos y acerca de.
  - **Modo oscuro** con interruptor en la barra superior (persistido en localStorage + detección del sistema).
- **Base de datos PRECONS III** (seed v1) cargada en el dispositivo con **IndexedDB vía Dexie** (offline-first): 5 sobre grupos (secciones 01–05), 45 grupos, 241 sub grupos y **2.058 renglones** con costos completos, parseados de los listados oficiales del MICONS.
- **PWA desde el inicio**: manifest.webmanifest, service worker (estáticos cache-first, páginas network-first con respaldo), iconos 192/512 + favicon generados, instalable en móvil y escritorio.
- **Pipeline de ingesta reproducible**: parser por coordenadas de los PDF oficiales (`scripts/ingesta/parsear_precons.py`) con validación de invariantes (prefijos jerárquicos, unicidad, total = SinMAT + MAT).
- **Tests de integridad** (Vitest, 6/6 en verde) sobre el seed publicado.

### Corregido

- Tabla `_meta` de Dexie declarada correctamente en el esquema (v2) para registrar la versión de la base instalada.
- Desbordamiento horizontal en pantallas de 375 px (barra superior móvil compacta y migas de pan con elipsis).
- Renderizado del changelog en la app con formato real (negritas, enlaces, código inline) en lugar de Markdown crudo.
- Búsqueda: descarte de resultados de consultas obsoletas (número de serie) para evitar el estado "Buscando…" colgado.

## [Sección 1] — 2026-12-02: Investigación y Propuesta Técnica

### Añadido

- **Infraestructura del repositorio:** repo privado principal `preconsnav` + repo público `preconsnav-releases` para instaladores de escritorio.
- **Lineamientos de desarrollo** (`AGENTS.md`): autoría de commits (autor: Reidel Alcantara, coautor: GLM 5.3), versionado SemVer, español en comentarios y UI, organización de documentación en `docs/`, seguridad de credenciales y flujo por secciones.
- **Investigación de dominio** (`docs/investigacion/`):
  - Análisis de las 3 capturas del software PRECODI: estructura jerárquica de 4 paneles sincronizados (Sobre Grupo → Grupo → SubGrupo → Renglón) con columnas Código, Descripción, u/m, C. Directo, C.M, C.H, C.E.
  - Investigación PRECONS III: Resolución 173/2025 (MICONS) + Resolución 153/2025 (MFP), Gaceta Oficial No. 45 del 12/05/2025; deroga Res. 38/2021 y 104/2021 (PRECONS II); utilidad máx. 15 % sobre costos y gastos; tarifas de mano de obra hasta 5 veces las vigentes; vigencia desde julio de 2025.
- **Propuesta Técnica completa** (`docs/propuesta-tecnica/`): visión, alcance por fases, arquitectura multiplataforma (un solo repo), stack detallado, modelo de datos PRECONS III, estrategia offline-first + sincronización, CI/CD y plan de releases — con 4 ADRs, diagrama de arquitectura y PDF.
- **Biblia del proyecto** (`docs/Estado de Desarrollo.md`): registro completo de la Sección 1.
- **Flujos de trabajo automatizados** previstos y documentados (`docs/flujos-trabajo/`); `ci.yml` y `deploy-vercel.yml` listos en `.github/workflows/`.

[0.1.0]: https://github.com/ReidelAlcantara/preconsnav/releases/tag/v0.1.0
[Sección 1]: https://github.com/ReidelAlcantara/preconsnav
