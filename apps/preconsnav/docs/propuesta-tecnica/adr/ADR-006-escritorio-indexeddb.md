# ADR-006: Escritorio con IndexedDB del WebView (Dexie) en vez de SQLite nativo

**Estado:** Aceptado (Sección 10) · **Fecha:** 2026-12-03 · **Decisor:** GLM 5.3, desviación justificada de ADR-002/ADR-003

## Contexto

ADR-002/ADR-003 planificaron el escritorio (Tauri 2) con **SQLite** vía
`tauri-plugin-sqlite` detrás de un patrón Repository, para tener "dos motores pero una
sola UI". La F1 se implementó directamente sobre Dexie (IndexedDB) sin la capa
Repository, y la F3 llegó con esa base de código ya madura y probada.

## Decisión

**El escritorio usa la MISMA capa Dexie/IndexedDB de la web, dentro del WebView2 de
Tauri**, sin SQLite ni Repository en esta fase:

- WebView2 (Chromium) soporta IndexedDB de forma estable y persistente en el perfil
  del WebView: la app funciona sin tocar una sola línea del código de datos.
- La base se sirve del seed empaquetado (`out/data/precons.json`) exactamente igual
  que en la PWA: primera ejecución 100 % offline.
- La sincronización por diffs (ADR-005) del escritorio consulta **la web de
  producción** (`https://preconsnav.vercel.app/api/*`, con CORS) porque el paquete de
  Tauri es estático y no trae servidor: el escritorio también se actualiza sin
  reinstalar.
- La ficha del renglón pasó de ruta dinámica (`/renglon/230101`) a query param
  (`/renglon?codigo=230101`) porque `output: export` no soporta rutas dinámicas; en la
  web un rewrite conserva vivas las URLs antiguas.

## Justificación

- **Una sola base de código ya era el requisito duro** (ADR-001); mantener dos motores
  con Repository "por diseño" añade superficie de bugs hoy sin ninguna ganancia
  visible para el usuario.
- IndexedDB en WebView2 es exactamente el mismo motor que ya sirve la PWA en
  Chrome/Edge: la app lleva desde v0.1.0 almacenando decenas de miles de filas en Dexie
  con transacciones atómicas verificadas.
- El binario de escritorio queda más pequeño (sin plugin SQL ni su puente de comandos).

## Consecuencias

- Si en el futuro (F5+) se guardan datos de usuario o presupuestos locales, se
  reevalúa SQLite (requisitos de backup/limpieza del perfil del WebView) y ahí sí se
  introduce el Repository con las dos implementaciones como planearon los ADR originales.
- La desinstalación de la app borra el perfil del WebView (datos incluidos); para una
  app de consulta es aceptable y el seed se reinstala solo en el primer arranque.
- Registro de la desviación: los ADR-002/003 quedan vigentes como dirección de diseño;
  este ADR documenta el ajuste pragmático de F3.
