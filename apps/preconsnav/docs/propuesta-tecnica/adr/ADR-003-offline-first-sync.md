# ADR-003: Estrategia offline-first con Dexie (web) + SQLite (escritorio) y patrón Repository

**Estado:** Propuesto (Sección 1) · **Fecha:** 2026-12-02 · **Decisor:** GLM 5.3, aprobación pendiente del orquestador

## Contexto

Requisito duro del orquestador: **app offline-first desde el inicio** y **sincronización inteligente con red disponible**. En Cuba la conectividad es intermitente y los datos móviles caros; la app debe ser 100 % funcional sin red y consumir lo mínimo cuando la hay.

## Decisión

1. **Fuente de lectura local, siempre.** Toda consulta de la jerarquía PRECONS y de los renglones se resuelve contra el almacenamiento local del dispositivo:
   - Web/PWA/Telegram: **IndexedDB vía Dexie.js** (índices por código, descripción, subgrupo).
   - Escritorio (Tauri): **SQLite** mediante `tauri-plugin-sqlite`.
2. **Patrón Repository** (`src/lib/data/repository.ts`): una interfaz única (`RenglonRepository`, `JerarquiaRepository`) con dos implementaciones (Dexie / SQLite). El código de dominio y UI no sabe qué motor hay debajo.
3. **Seed empaquetado en el build:** el paquete de datos vigente viaja dentro de la app (JSON comprimido), de modo que el primer arranque offline ya tiene información.
4. **Sincronización por diffs versionados:** tabla/registro `VersionBase` en Neon; el cliente pide `GET /api/sync?desde=N` y recibe solo el delta (upserts/borrados) hasta la versión vigente; se aplica en transacción local atómica.
5. **Disparadores de sync:** evento `online`, apertura de la app con red, y chequeo periódico conservador (24 h). Feedback discreto (banner de versión).

## Justificación

- Dexie es el estándar de facto para IndexedDB tipada con consultas indexadas sobre decenas de miles de registros (el PRECONS completo puede rondar eso).
- El patrón Repository permite a la UI y al dominio ser idénticos entre web y escritorio (requisito: un solo código).
- Los diffs versionados minimizan el consumo de datos (decenas de KB por actualización vs MB completos) — crítico para el costo de datos en Cuba.
- La transacción atómica garantiza que un diff a medias nunca corrompe la base local.

## Consecuencias

- Dos motores que mantener, pero la superficie del Repository es pequeña (CRUD + búsqueda).
- El pipeline de ingesta debe generar diffs consistentes (los hace el script de seed en CI).

## Alternativas descartadas

- **localStorage:** sin índices ni capacidad para el volumen de renglones.
- **PouchDB/CouchDB (sync automática):** elegante pero exige servidor CouchDB (no cabe en Vercel/Neon gratis) y pesa más de lo necesario.
- **Solo-servidor con caché SW:** no cumple "offline-first desde el inicio" para datos dinámicos de consulta.
- **Crouton/SQLite WASM en web:** viable, pero IndexedDB tiene soporte más universal en WebViews (Telegram) y no requiere WASM de ~1 MB.
