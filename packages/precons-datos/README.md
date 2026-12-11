# @suite/precons-datos

Tipos y acceso de lectura a la jerarquía **PRECONS III** — F-C.1 del plan de fusión.
Es la base de FD-3 (validación de precios importados), FD-4 (renglones oficiales
sin digitar precios) y FD-11 (escenarios de precios por `VersionBase`).

## Qué contiene

- **Tipos canónicos** (`src/tipos.ts`): la jerarquía oficial — Sobre Grupo (2
  dígitos) → Grupo (3) → Sub Grupo (4) → Renglón (5-7, 16 847 en la v39) — con
  exactamente los mismos nombres de campo de las tres representaciones que ya
  existen (JSON empaquetado de `public/data`, IndexedDB del cliente y respuesta
  de `/api/sync`): el paquete no traduce nada. Dos familias: jerarquía pura
  (la que viaja al cliente) y versionada (la del servidor: `versionBase` +
  `activo` como tombstone).
- **Reglas de códigos** (`src/codigos.ts`): la codificación posicional oficial
  — nivel por longitud, padre por prefijo, cadena completa de ancestros.
- **Carga y validación** (`src/base.ts`): `cargarBase` valida la estructura
  completa (longitudes, prefijos heredados, huérfanos, duplicados) e indexa
  por código con hijos precalculados. Una base corrupta lanza
  `ErrorBasePrecons` con todos los problemas: no se usa a medias.
- **Consultas** (`src/consulta.ts`): `porCodigo` (cualquier nivel), `hijosDe`
  (navegación), `rutaDeRenglon`, `buscarRenglones` (la semántica de PreconsNav:
  prefijo numérico o texto con todas las palabras, ignorando tildes) y
  `contarBase`.
- **Versiones y tombstones** (`src/version.ts`): `difDesde` — la semántica
  exacta de `/api/sync` en puro (upserts: activos con `versionBase > desde`;
  borrados: códigos de tombstones posteriores) —, `esDifValido` (la defensa
  del cliente ante diffs corruptos) y `snapshotVigente`.

Sin dependencias de runtime: solo tipos y funciones puras.

## Uso

```ts
import { cargarBase, buscarRenglones, difDesde } from "@suite/precons-datos";
import baseEmpaquetada from "./public/data/precons.json"; // BasePrecons

// Lectura (cliente o servidor): validar + indexar una vez
const base = cargarBase(baseEmpaquetada);
const maniguas = buscarRenglones(base, "manigua");
// → renglones con ruta completa (sobreGrupo · grupo · subGrupo) y precios

// Diff de una base versionada del servidor (la misma semántica de /api/sync)
const dif = difDesde(baseServidorVersionada, 39);
```

## Convenciones

- Los tests de `tests/datos-reales.test.ts` corren contra la **base real v39**
  (el paquete empaquetado de `apps/preconsnav/public/data/precons.json`, sin
  duplicados): los invariantes estructurales deben sostenerse sobre los
  16 847 renglones; los conteos exactos se aflojan a mínimos porque la base
  crece con cada versión publicada.
- El resto de la suite usa una base sintética mínima (`tests/ayuda.ts`) con
  códigos del formato oficial, para probar los bordes (huérfanos, prefijos,
  tombstones) sin depender de datos grandes.
