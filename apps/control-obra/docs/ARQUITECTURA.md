# 🏗️ ARQUITECTURA — Control de Obra Cuba

## Visión general

```
┌────────────────────────────────────────────────────────────┐
│  NAVEGADOR (web / PWA instalada en Windows)                │
│                                                            │
│  React 19 + Vite + Tailwind (UI glass)                     │
│        │                                                   │
│        ▼                                                   │
│  ┌─────────────────┐     ┌──────────────────────────┐      │
│  │ Dexie/IndexedDB │◄────┤ Motor de dominio (puro)   │      │
│  │  FUENTE DE      │     │ src/domain/motor.ts       │      │
│  │  VERDAD LOCAL   │     │ · calcularSaldos()        │      │
│  │                 │     │ · analizarCertificacion() │      │
│  └───────┬─────────┘     └──────────────────────────┘      │
│          │ toda escritura encola SyncOp                    │
│          ▼                                                 │
│  ┌─────────────────┐     ┌──────────────────────────┐      │
│  │ syncOps (cola)  │────►│ sync/engine.ts           │      │
│  │                 │◄────┤ push por lotes / pull δ  │      │
│  └─────────────────┘     │ auto: red, foco, 60 s   │      │
│                          └───────────┬───────────────┘      │
│  Service Worker (shell offline)      │ HTTPS                │
└──────────────────────────────────────┼─────────────────────┘
                                       ▼
┌────────────────────────────────────────────────────────────┐
│  VERCEL (serverless, plan Hobby)                           │
│  POST /api/sync/push   ← ops idempotentes (opId), LWW rev  │
│  GET  /api/sync/pull?since=…   → delta de cambios          │
└──────────────────────────────┬─────────────────────────────┘
                               ▼
┌────────────────────────────────────────────────────────────┐
│  NEON POSTGRES (free, region us-west-2)                    │
│  obras · partidas · suplementos · certificaciones ·        │
│  lineas_cert · conceptos_normativa · config_items ·        │
│  sync_log (auditoría/idempotencia)                          │
│  Esquema: prisma/schema.prisma (8 modelos, F-B.6) ·        │
│  baseline SQL: prisma/migrations/0_init                    │
└────────────────────────────────────────────────────────────┘
```

## Principios

1. **Offline-first real**: la app NUNCA espera a la red para funcionar. Todo
   lee/escribe en IndexedDB (Dexie). La sincronización es un proceso aparte con
   cola propia. Si Neon está suspendido (plan free), la cola reintenta.
2. **Lógica de dominio pura**: `src/domain/motor.ts` no sabe nada de UI ni de
   red; recibe arrays y devuelve resultados → 100% testeable (8 tests).
3. **Un solo modelo compartido**: `src/shared/types.ts` define las entidades
   usadas por cliente y servidor; el SQL de Neon es su espejo (snake_case).
4. **Idempotencia + LWW**: cada operación lleva `opId` único (no se aplica dos
   veces) y cada entidad lleva `rev` (gana la revisión mayor). Esto hace la
   sincronización segura con múltiples dispositivos y con reintentos.

## Flujo de una certificación (el corazón del negocio)

```
Excel certificación (constructor)
   │ 1. parsePresupuesto()  ← detecta columnas por fuzzy matching,
   │                          bloques por "Listado de Cantidades :",
   │                          renglones (RC 6 dígitos) vs suministros
   ▼
ImportPreview (UI: revisar cabecera, totales, advertencias ±2%)
   │ 2. previsualizarCertificacion()
   │     · carga partidas de la obra (contrato + suplementos)
   │     · matching línea → partida por CÓDIGO RC (techo = suma de
   │       todos los volúmenes con ese código en la obra)
   │     · analizarCertificacion(previas, nuevas):
   │         acumulado = previo + acumulada_esta_cert
   │         si acumulado > techo → ExcesoPartida (cantidad × precio)
   ▼
Pantalla de análisis (⚠ N actividades excedidas por X CUP)
   │ 3. importarCertificacion() — al confirmar
   │     · guarda Certificacion + LineasCert en Dexie
   │     · congela el análisis como snapshot (analisis JSONB)
   │     · encola syncOps
   ▼
Saldos recalculados al vuelo por calcularSaldos() en la UI
```

## Modelo de datos (resumen)

- **Obra**: nombre, constructor, nº contrato, código PRECONS, montos cacheados.
- **Partida**: código RC (o suministro anidado con `codigoSuministro`),
  descripción, UM, cantidad (volumen contratado), precio, importe, etapa,
  brigada, listado, `origen` (contrato | suplemento N).
- **Suplemento**: nº, descripción, monto, nº listados.
- **Certificacion**: nº, periodo, monto, `analisis` (snapshot de excesos).
- **LineaCertificacion**: partidaId (match), código, cantidad acumulada,
  importe, etapa.

Claves de agrupación canónica: **código RC** (ver regla 1 de dominio en
AGENTS.md). Índices Dexie: `[obraId+codigo]` para el matching O(1).

## Sincronización

- **Push**: lotes de ≤200 ops → `/api/sync/push`. El servidor aplica
  upsert LWW y registra en `sync_log`. Si falla una op (p.ej. FK por orden),
  vuelve a `pending` con `attempts++`; a las 5 se retiene para revisión.
- **Pull**: `?since=lastPullAt` devuelve deltas por `updated_at`; el cliente
  fusiona LWW localmente. Las líneas de certificación siempre se sobreescriben.
- **Orden de operaciones**: partidas antes que obras no es problema (FK solo en
  Neon, con retries la obra llega antes en el segundo intento). Mejora futura:
  ordenar la cola por dependencias.

## Decisiones registradas

| # | Decisión | Alternativa descartada | Motivo |
|---|---|---|---|
| 1 | Dexie (IndexedDB) como verdad local | localStorage / SQLite-WASM | Consultas indexadas, transacciones, tamaño |
| 2 | Cola de ops + LWW rev | CRDT | Complejidad; con 1 inversionista y pocos dispositivos LWW basta |
| 3 | Matching por código RC solamente | código+etapa | El constructor certifica con etapas/listados distintos; mismo RC en varios listados |
| 4 | Suministros importados y contados en presupuesto | ignorarlos | El inversionista paga materiales (19.9M de 25.3M en el contrato real); su techo real los incluye |
| 5 | Parser propio sobre SheetJS | usar sheet_to_json directo | El formato es de bloques anidados, no tabular; se necesita fuzzy matching de cabeceras |
| 6 | PWA instalable en vez de Electron/Tauri | .exe nativo | Cero mantenimiento extra, mismo stack, offline garantizado por SW |
| 7 | API serverless Vercel + Neon serverless driver | contenedor Express | Plan free del usuario, escala a cero, sin servidores |

## Anexo (Sesión 6, v1.3.0): catálogo de configuración y reanálisis retroactivo

**config_items (Dexie v3 / Neon v4)**: entidad global (sin FK a obras) con
`tipo` (constructor | objetoObra | ubicacion | inversionista), `valor`,
`descripcion`, rev/deleted para LWW. Sin UNIQUE en Neon: la lectura
(`valoresSugeridos`) deduplica catálogo + valores ya usados en obras, y así
el push nunca puede fallar por duplicados creados en dos dispositivos (la
lección aprendida de la cola interminable). Sincroniza como cualquier otra
entidad (`configItem`, FK_RANK 0).

**Reanálisis retroactivo** (`reanalizarCertificacionesObra`): cuando cambia
el presupuesto (suplemento/normativa importados o eliminados, certificación
eliminada) se recorren las certificaciones en orden de `fechaRegistro`:
1) re-matcheo de líneas con `partidaId=null` contra las partidas actuales
(un código certificado sin presupuesto queda cubierto si el suplemento que
lo trae llegó después); 2) recálculo del snapshot `analisis` contra el
presupuesto VIGENTE (techo = contrato + todos los suplementos vivos). Los
cambios suben rev+1 y se propagan por el sync normal. Es la materialización
de la regla «certificación presentada antes del suplemento se verifica
contra él aunque haya llegado después».

## Anexo (Sesión 7, v1.4.0): exportación, alertas al límite y gráficos

**Exportación de la hoja de resumen** (`src/domain/exportar.ts`): workbook
SheetJS con 5 hojas (Resumen/Saldos/Alertas/Certificaciones/Normativa;
Normativa solo si hay conceptos importados). Los constructores `aoa*` son
funciones puras testeables en Node; solo `exportarObraExcel` toca el
navegador (XLSX.writeFile → descarga). Formatos de celda z: moneda,
cantidades y %; autofiltro en Saldos; nombre de archivo
«Hoja de resumen - Obra - fecha.xlsx» (saneado para Windows).

**Reporte imprimible** (`src/views/ReporteImprimible.tsx`, ruta
`#/obras/:id/reporte`): tema papel `.reporte-hoja` con `.rep-*`. La regla
`@media print` (index.css) oculta `.no-print` y elimina el fondo glass; el
usuario imprime en papel o «Guardar como PDF» desde el diálogo de impresión
del navegador. Tablas anchas envueltas en `overflow-x:auto` (móvil 375px
verificado). Alternativa evaluada y descartada: librerías de PDF (jsPDF) —
mayor peso (ya 926 KB de bundle) y el pipeline nativo del navegador es
suficiente y dependencia-cero.

**Alertas al límite del techo**: `UMBRAL_AL_LIMITE_PCT = 90` en el motor;
`detectarCercaDeTecho` (≥90% con certificado > 0, sin exceder, orden por %
desc), `estadoActividad` (Excedida/Al límite/Saldo) y `resumirAlertas`
(excedidas + alLimite + pendienteAlLimiteCUP). Se muestran en: banner del
Resumen (ámbar, desplegable), badge y filtro «Solo al límite» en Partidas
(sustituye al antiguo «Al tope» ≥95), KPI y tabla en Estadísticas, y la hoja
«Alertas» del Excel (excedidas arriba, al límite abajo).

**Gráfico de evolución** (`GraficoEvolucion` en ObraDetalle): SVG sin
dependencias — barras por certificación (gradiente sky) + línea punteada
ámbar del certificado acumulado sobre escala común, guías de eje con formato
compacto (k/M), tooltips nativos por barra y punto. ViewBox 720×240
responsivo con scroll horizontal en móvil.
