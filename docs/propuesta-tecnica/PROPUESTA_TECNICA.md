# Propuesta Técnica — PreconsNav

> **Proyecto:** PreconsNav — Navegador del PRECONS III para presupuestistas de la construcción en Cuba
> **Versión del documento:** 1.0 · **Fecha:** 2026-12-02 · **Sección:** 1 (Investigación y Propuesta)
> **Autor:** GLM 5.3 (agente de desarrollo) · **Orquestador:** Reidel Alcantara Castellano
> **Estado:** Pendiente de aprobación por el orquestador

---

## 1. Visión del producto

**PreconsNav** es la herramienta de consulta moderna del **PRECONS III** (Sistema de Precios de Construcción y Montaje de Cuba, Resolución 173/2025 — MICONS): una aplicación multiplataforma, **offline-first**, que organiza la jerarquía oficial **Sobre Grupo → Grupo → Sub Grupo → Código/Descripción** (el concepto validado por el software PRECODI) para que cualquier presupuestista encuentre en segundos el renglón que necesita, con o sin conexión, desde la web, Telegram o su PC con Windows.

### Principios rectores

1. **El presupuestista primero.** UI en español, terminología exacta del oficio, navegación por la jerarquía mental del presupuestista (la de PRECODI), cero fricción.
2. **Offline-first desde el inicio.** La app funciona 100 % sin red; la red solo se usa para actualizar la base de datos cuando está disponible. Diseñado para la realidad de conectividad cubana (datos caros e intermitentes).
3. **Un solo código para todas las plataformas.** Un repo, un dominio de negocio compartido, adaptadores por plataforma (web/PWA, Telegram, escritorio Tauri).
4. **Datos públicos, pipeline reproducible.** El contenido PRECONS III es público (MICONS); su ingesta es un pipeline versionado y auditable en el repo.

## 2. Alcance por fases

| Fase | Contenido | Criterio de salida |
|---|---|---|
| **F0 — Fundación** (esta sección) | Investigación, propuesta técnica, repos, lineamientos, CI base | Propuesta aprobada, repos operativos |
| **F1 — App web PWA (MVP)** | Next.js 16 + PWA: pantalla de bienvenida con efectos de carga, navegador jerárquico de 4 niveles, búsqueda global, ficha del renglón, changelog visible en la app, datos seed PRECONS III (los sobregrupos confirmados) | Deploy en Vercel funcionando con datos reales y Lighthouse PWA ≥ 90 |
| **F2 — Offline + sincronización** | IndexedDB (Dexie) precargada, cola de sincronización con detección de red, diffs versionados desde API | App 100 % usable en avión; actualiza base al volver la red |
| **F3 — Escritorio Windows (Tauri 2)** | Empaquetado del frontend en Tauri 2, SQLite local vía plugin, instaladores NSIS+MSI, firma, publicación en repo de releases | Instalador.exe instalado en Windows, auto-actualización |
| **F4 — Mini App Telegram** | Integración Telegram Mini Apps SDK (misma UI web, theming Telegram, bot padre) | Mini app abrible desde Telegram móvil/escritorio |
| **F5 — Valor agregado** (posterior) | Favoritos, historial, comparador de renglones, exportación (CSV/PDF), calculadora de precio conforme Res. 153/2025 (utilidad 15 %, topes de mano de obra) | Funciones liberadas por versión |

> La app nace como **PWA desde el inicio** (requisito del orquestador): manifest, service worker y presupuesto de datos controlado desde F1.

## 3. Arquitectura multiplataforma (un solo repo)

![Arquitectura de PreconsNav](arquitectura-preconsnav.png)

*Diagrama completo: [arquitectura-preconsnav.png](arquitectura-preconsnav.png) — capas de presentación, núcleo compartido y datos.*

### Decisiones clave (ADR-001…004, ver `adr/`)

1. **Next.js 16 App Router + TypeScript estricto** como base única de UI y lógica. La misma app se sirve en Vercel (web/PWA), se incrusta en Telegram (Mini App) y se empaqueta en Tauri (escritorio).
2. **Tauri 2.0+ para escritorio Windows**, no Electron: binarios ~10 MB vs ~150 MB, menor RAM, WebView2 nativo de Windows, instaladores NSIS/MSI y auto-actualizador integrado. Ideal para el hardware modesto típico y para redes lentas de descarga.
3. **Offline-first con doble almacenamiento:** IndexedDB vía **Dexie.js** en web/PWA/Telegram (con el seed empaquetado) y **SQLite** (plugin oficial `tauri-plugin-sqlite`) en escritorio; un **patrón Repository** abstrae el motor, de modo que el código de dominio no cambia entre plataformas.
4. **Sincronización por diffs versionados:** cada publicación de la base PRECONS III genera un paquete versionado (`version_base`); el cliente pregunta "¿qué hay desde mi versión?" y descarga solo el delta. Neon es la fuente de verdad; Vercel sirve la API y los paquetes JSON estáticos por CDN.

### Por qué este stack (y no otro)

| Requisito | Elección | Alternativa descartada | Razón |
|---|---|---|---|
| Web PWA moderna | **Next.js 16** | React SPA pura / Remix | PWA + SSR/estático híbrido, ecosistema, deploy Vercel nativo, un solo framework para todo |
| Escritorio Windows ligero | **Tauri 2** | Electron | Peso (10 vs 150 MB), RAM, instaladores, auto-update; requisito explícito Tauri 2.0+ |
| DB serverless gratuita | **Neon Postgres** | Supabase | Requisito del orquestador; escalado a cero en plan gratuito, branching para staging |
| ORM | **Prisma** | Drizzle | Madurez, migraciones versionadas, seeds idempotentes |
| UI | **Tailwind CSS 4 + shadcn/ui** | MUI / Bootstrap | Componentes accesibles, ligeros, sin runtime CSS-in-JS, control total del bundle |
| Datos locales web | **Dexie.js (IndexedDB)** | localStorage | Consultas indexadas sobre ~decenas de miles de renglones, soporte offline real |
| Estado de servidor | **TanStack Query** | Redux | Caché, reintento y sincronización con menos código |
| Búsqueda | **MiniSearch / FlexSearch** (índice local) | Algolia | Offline: el índice vive en el dispositivo, cero costo, cero dependencia de red |
| Telegram | **Mini Apps SDK** (@telegram-apps/sdk) | Bot de chat puro | Requisito del orquestador; reutiliza la UI web completa |
| CI/CD | **GitHub Actions** | Otros | Integración nativa con los repos y con Vercel |

### Presupuesto de costos (todo en planes gratuitos)

| Servicio | Plan | Límite relevante | Uso previsto |
|---|---|---|---|
| Vercel | Hobby | 100 GB bandwidth/mes | PWA + API de sync (JSON comprimido, caché CDN) |
| Neon | Free | 0.5 GB almacenamiento | Base PRECONS III (~50–200 MB con índices) + metadatos |
| GitHub | Free | Actions: 2000 min/mes | CI + builds Tauri (self-hosted opcional luego) |
| Telegram | Gratuito | — | Mini App hospedada en la misma URL de Vercel |

> Riesgo de límites: bajo. El contenido se sirve mayormente estático (CDN) y la DB solo responde diffs. Monitoreo con límites de Neon y ancho de banda de Vercel en el flujo de CI.

## 4. Modelo de datos (PostgreSQL/Prisma — fuente de verdad)

```prisma
// Jerarquía PRECONS: el código es la clave natural (prefijo jerárquico heredado de PRECODI)
model SobreGrupo {
  codigo     String   @id      // 2 dígitos: "01", "13", "23"…
  descripcion String
  orden      Int                // orden de listado oficial
  grupos     Grupo[]
}

model Grupo {
  codigo      String   @id      // 3 dígitos: "130"…
  descripcion String
  sobreGrupoId String
  sobreGrupo  SobreGrupo @relation(fields: [sobreGrupoId], references: [codigo])
  subgrupos   SubGrupo[]
}

model SubGrupo {
  codigo      String   @id      // 4 dígitos: "1301"…
  descripcion String
  grupoId     String
  grupo       Grupo @relation(fields: [grupoId], references: [codigo])
  renglones   Renglon[]
}

model Renglon {
  codigo        String  @id     // 5–7 dígitos: "230101"… (prefijo del SubGrupo)
  descripcion   String
  unidadMedida  String          // "m2", "ml", "m3", "c2", "d2"…
  costoDirecto  Decimal @db.Decimal(12, 4)
  costoMateriales Decimal @db.Decimal(12, 4)   // C.M
  costoManoObra  Decimal @db.Decimal(12, 4)    // C.H
  costoEquipo    Decimal @db.Decimal(12, 4)    // C.E
  subGrupoId    String
  subGrupo      SubGrupo @relation(fields: [subGrupoId], references: [codigo])
  varianteDeId  String?         // renglones variantes (PRECONS)
  varianteDe    Renglon? @relation("variantes", fields: [varianteDeId], references: [codigo])
  variantes     Renglon[] @relation("variantes")
  versionBase   Int             // versión del paquete de datos donde entró/cambió
  activo        Boolean @default(true)
  @@index([descripcion])        // búsqueda por descripción
  @@index([subGrupoId])
}

// Versionado de la base para sincronización por diffs
model VersionBase {
  version     Int     @id      // secuencial: 1, 2, 3…
  fecha       DateTime
  descripcion String           // "Bases de costos 2025 PRECONS III — sobregrupos 01–13"
  cambios     Json             // diff: {upserts: [...], deletes: [...]} generado por el pipeline
}
```

**Reglas de integridad del dominio** (validadas en el análisis de PRECODI):
- `costoDirecto = costoMateriales + costoManoObra + costoEquipo` (verificado en las capturas: 230101 → 0.2173 + 0.6112 + 0 = 0.8285 ✓).
- El código del hijo siempre empieza con el código del padre (`13` → `130` → `1301` → `130101`).
- Longitud variable del código de renglón (5–7 dígitos): el ordenamiento y la búsqueda operan por string, no por longitud.

## 5. Estrategia offline-first y sincronización inteligente

### Funcionamiento sin conexión (estado normal en Cuba)

1. **Primer arranque (online):** la app descarga del CDN el paquete de datos vigente (JSON comprimido) y lo carga en IndexedDB/SQLite. Pantalla de bienvenida con animación de carga mientras tanto.
2. **Primer arranque (offline):** la app ya trae un seed mínimo empaquetado en el build (jerarquía completa + renglones de los sobregrupos confirmados), de modo que incluso sin red hay información útil desde el minuto cero.
3. **Uso diario:** todo se lee del almacenamiento local (búsqueda indexada local, cero peticiones). La app es totalmente funcional en modo avión.

### Sincronización cuando hay red

1. El cliente escucha `online`/`offline` y un intervalo conservador (p. ej. cada 24 h de uso, o al abrir la app con red).
2. `GET /api/sync?desde=versionLocal` → el servidor responde solo el delta hasta la versión vigente (`VersionBase.cambios`).
3. El cliente aplica el diff en una transacción local atómica y actualiza su `versionLocal`.
4. Feedback discreto al usuario: banner "Base actualizada a la versión N (dd/mm/aaaa)".
5. Si el diff falla a mitad, transacción reversible → reintento en la próxima ventana de red (integridad garantizada).

### Versionado del contenido

- El pipeline de ingesta (parseo de PDFs oficiales → JSON normalizado) genera un PR con el seed actualizado y bump de `VersionBase`.
- Cada paquete queda firmado con hash SHA-256 para verificación de integridad en el cliente.

## 6. Experiencia de usuario (F1)

- **Pantalla de bienvenida moderna:** splash con logo animado, barra de progreso de carga de la base local y estado de sincronización ("Datos PRECONS III cargados · v3 · 02/12/2026").
- **Navegación tipo PRECODI mejorada:** cascada Sobre Grupo → Grupo → Sub Grupo → Renglones (4 paneles en desktop, navegación por pasos en móvil), breadcrumbs, selección con teclado, y la fila activa siempre visible.
- **Búsqueda global instantánea:** un solo campo busca por código exacto, prefijo o palabras de la descripción (índice local FlexSearch), con resaltado de coincidencias y filtros por sobregrupo.
- **Ficha del renglón:** código grande y copiable, descripción completa, u/m, desglose C. Directo / C.M / C.H / C.E, jerarquía completa navegable, variantes relacionadas.
- **Changelog dentro de la app** (requisito): pantalla "Novedades" que lee el `CHANGELOG.md` empaquetado.
- **Accesibilidad y bajo ancho de banda:** contraste AA, foco visible, atajos (`/` para buscar), tipografía de sistema (cero fuentes web externas), tablas virtualizadas para miles de renglones.

## 7. Infraestructura y CI/CD

| Flujo (GitHub Actions) | Disparador | Qué hace |
|---|---|---|
| `ci.yml` | push/PR | Lint (ESLint) + typecheck (tsc) + tests (Vitest) + build web |
| `deploy-vercel.yml` | push a `main` (tras CI) | Deploy a producción Vercel (token en secretos) |
| `release-desktop.yml` | tag `v*` | Build Tauri Windows → artefactos + checksums → GitHub Release en repo público de releases |
| `docs.yml` | cambios en `docs/**` | Verificación de enlaces y estructura de la documentación |
| `changelog.yml` | cambios en `CHANGELOG.md` | Valida que la versión del changelog coincide con `package.json` |

**Protección de secretos:** `VERCEL_TOKEN`, `NEON_CONNECTION_STRING` y `GH_RELEASE_PAT` como GitHub Secrets; nada de credenciales en el código (ver `AGENTS.md` §8.1).

## 8. Riesgos y mitigaciones

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| No obtener los PDF oficiales PRECONS III desde el exterior | Alta | Alto (seed incompleto) | El orquestador (en Cuba) los descarga y aporta; la app se lanza con lo confirmado y se completa por diffs |
| Límites del plan gratuito (Neon 0.5 GB / Vercel 100 GB) | Baja | Medio | Contenido mayormente estático en CDN; diffs comprimidos; monitoreo en CI |
| Cambios normativos del PRECONS III (nuevas bases) | Media | Bajo | `VersionBase` + diffs: la base se actualiza sin tocar el código |
| Botnet/scraping de la API de sync | Baja | Medio | Rate limit en API routes + contenido estático cacheado |
| Telegram Mini App: cambios en políticas/plataforma | Baja | Bajo | La mini app es la misma web; riesgo solo cosmético |
| Hardware Windows antiguo en presupuestistas | Media | Medio | Tauri (ligero), WebView2, binarios pequeños, sin dependencias pesadas |

## 9. Plan de ejecución inmediato (próximas secciones)

1. **Sección 2 — F1 kickoff:** scaffolding Next.js 16 + TypeScript + Tailwind 4 + shadcn/ui, PWA (manifest + service worker), pantalla de bienvenida con efectos de carga, navegador jerárquico con datos demo (jerarquía completa confirmada + renglones de las capturas), CI completo, primer deploy Vercel. Versión `0.1.0`.
2. **Sección 3 — Datos reales:** pipeline de ingesta de los PDF oficiales (aportados por el orquestador), seed en Neon, API de sync por diffs.
3. **Sección 4 — F2:** IndexedDB/Dexie + cola de sincronización + modo avión completo.
4. **Sección 5 — F3:** Tauri 2 (escritorio Windows), instaladores, primer release público en `preconsnav-releases`.
5. **Sección 6 — F4:** Mini App Telegram (bot + SDK + theming).
6. Secciones siguientes: F5 (favoritos, exportación, calculadora de precio).

## 10. Pendiente de decisión del orquestador

1. **Nombre del producto:** propongo **PreconsNav** (claro: PRECONS + navegador). ¿Aprobado o prefieres otro (p. ej. "PreconsPro", "Navegador PRECONS")?
2. **Paleta visual:** propongo azul industrial + ámbar (construcción) con modo oscuro. ¿Ok?
3. **Idioma de la marca:** "PreconsNav" con tagline en español. ¿Ok?
4. **Logo:** puedo generar propuestas con IA en la Sección 2.
5. **Datos de inicio:** ¿puedes descargar los PDF de [micons.gob.cu/marco-normativo](https://www.micons.gob.cu/marco-normativo) (Bases de Costos 2025 PRECONS III, por sobregrupo) y aportarlos en la Sección 2? Con eso el seed sale con datos reales desde el primer deploy.

---

*Aprobada esta propuesta, la Sección 2 arranca con el scaffolding y el MVP. Toda decisión que cambie algo de este documento generará un ADR nuevo en `adr/` y quedará registrada en la biblia del proyecto.*
