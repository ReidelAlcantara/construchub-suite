# @suite/sync

Motor de sincronización unificado con **dos modos** — F-C.2 del plan de
fusión. Ambos patrones ya están probados en producción; el paquete los
generaliza y los hace **agnósticos del almacenamiento y del transporte**:
las apps inyectan puertos (interfaces) y el motor decide.

## Modo 1 · Catálogo (diff-pull — patrón de PreconsNav)

Datos de solo lectura versionados por `versionBase` (la jerarquía
PRECONS III). El cliente pregunta por los cambios posteriores a su
versión y los aplica en una transacción; nunca empuja nada.

```ts
import { verificarYAplicar } from "@suite/sync";

const resultado = await verificarYAplicar({
  versionLocal: () => db._meta.get("versionBase").then(f => f?.valor ?? null),
  obtenerMeta: () => fetch("/api/meta").then(r => r.json()), // HTTP !ok debe lanzar
  obtenerDif: (desde) => fetch(`/api/sync?desde=${desde}`).then(r => r.json()),
  aplicarDif: async (dif) => {
    await db.transaction("rw", [/* tablas */], async () => { /* borrados hijos→padres, upserts padres→hijos */ });
  },
});
// resultado.estado: "sin-base" | "al-dia" | "actualizada" | "sin-conexion" | "invalida"
```

Nunca lanza: offline es el estado normal, no un error. La validación de
forma del diff usa `esDifValido` de `@suite/precons-datos` por defecto
(inyectable).

## Modo 2 · Transaccional (cola LWW — patrón de Control de Obra)

Toda escritura local encola una op idempotente (`opId`). Con red, el
push envía por lotes y el pull fusiona por `rev` (last-write-wins) con
tombstones (`deleted`).

```ts
import { pushCola, fusionarCambios } from "@suite/sync";

const balance = await pushCola(miColaDexie, miPushFetch);
// { enviadas, aplicadas, omitidas, fallidas, error? } — nunca lanza

// dentro de la transacción del pull:
const acciones = fusionarCambios(cambiosDelServidor, (id) => locales.get(id));
// [{ accion: "poner" | "borrar", fila }]
```

Reglas de producción que el motor conserva (`pushCola`):

- **Trabadas**: ops quedadas en `syncing` (app cerrada a mitad de push)
  se recuperan a `pending` — sin esto quedan invisibles para siempre.
- **Muertas**: ops con intentos agotados (5 por defecto) se purgan antes
  de armar el lote — nunca se reenvían ni cuentan como pendientes.
- **Lote acotado** (200) y **orden por jerarquía FK** (`ordenarOps`):
  deletes hijos→padres primero, luego upserts padres→hijos. Sin esto, el
  DELETE de una obra puede llegar antes que los upserts de sus partidas
  y estos fallan por FK para siempre.
- **Resultados por opId** (contrato alambre `applied|skipped|error` de
  `api/sync/push.ts`): applied/skipped salen de la cola; error queda
  `failed` con `attempts+1` y el detalle.
- **Red caída**: todo el lote vuelve a `pending` — nada se pierde.

## Extras compartidos

- **`crearEstadoSync`**: estado observable (`online`, `pendientes`,
  `sincronizando`, `ultimoPush/Pull`, `error`) con suscripción — sin DOM.
- **`iniciarAutoSync`**: sincroniza al arrancar, cada 60 s (si hay red),
  al volver la conexión y al volver a la pestaña — con guards de
  plataforma (en Node queda solo el interval). Devuelve `stop()`.

## Dependencias

- `@suite/precons-datos` (modo catálogo: `DifSync`, `esDifValido`).
- Sin dependencias externas; los puertos (Dexie, fetch) los pone la app.
