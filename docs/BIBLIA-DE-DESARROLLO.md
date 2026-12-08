# 📖 BIBLIA DE DESARROLLO — Control de Obra Cuba

> Registro histórico completo del desarrollo. **Regla**: cada sesión de trabajo
> añade su entrada al final. Nada se borra; se corrige con nueva entrada.

---

## Sesión 1 — 3 de diciembre de 2026 · Fundación y MVP completo

**Participantes**: Reidel Alcantara Castellano (propietario, autoría) + ZCode (agente, coautoría).

### 1. Contexto y objetivo

El usuario (inversionista en Cuba) necesita controlar obras de construcción
presupuestadas con códigos PRECONS III. El constructor le presenta el
presupuesto de contrato (y suplementos si existen); luego va presentando
certificaciones. La app debe:

1. Importar presupuesto de contrato y suplementos (Excel PRECONS III).
2. Importar certificaciones que se descuenten automáticamente de los saldos.
3. Saber cuánto le resta al constructor por certificar, sin pasarse de los
   volúmenes contratados.
4. Si el constructor se pasa en alguna actividad, reportarlo: "en esta
   certificación se pasan N actividades, que representan X CUP".
5. Requisitos: offline-first, sincronización inteligente, separación por obra,
   filtro por constructor, splash moderna, registro de datos de obra (nombre,
   constructor, número de contrato), UI ultramoderna glass, web + escritorio
   Windows, importadores inteligentes que detecten campos de los Excel.

### 2. Decisiones de infraestructura tomadas

| Decisión | Elección | Por qué |
|---|---|---|
| Repo | GitHub privado `ReidelAlcantara/control-obra-cuba` | El usuario lo pidió privado |
| BD servidor | **Neon Postgres** (org "Inversionista", proyecto `control-obra-cuba`, región us-west-2) | Token provisto; serverless friendly |
| Hosting/API | **Vercel** (funciones serverless en `api/`) | Token provisto; CI/CD natural con GitHub |
| Frontend | Vite + React 19 + TS | Build rápido, PWA trivial, un solo artefacto estático |
| BD local | Dexie 4 (IndexedDB) | Offline-first real sin backend local |
| Parser | SheetJS + parser propio | Los Excel PRECONS tienen estructura de bloques, no tabular |

**Hallazgo de la API de Neon** (costó varios intentos): para crear la org por
API se requiere `subscription_type: "free_v3"` (enum válido), header `Referer`,
y el `org_id` va DENTRO de `project{}` al crear el proyecto. Documentado para
futuras sesiones.

### 3. Análisis de los Excel reales (descubrimientos clave)

Archivos analizados: `Presupuesto contrato.xlsx`,
`Presupuesto suplemento 1.xlsx`, `Presupuesto suplemento 2.xlsx` (obra real
"02603 Hotel Colony", constructor "Mipyme Los Velazquez").

Estructura del formato PRECONS III descubierta:

```
Fila 3:  Constructor: Mipyme Los Velazquez.
Fila 6:  Obra : 02603 Hotel Colony          ← código y nombre en la misma celda o la siguiente
Fila 7:  Listado de Cantidades : Puente sobre el Mar   ← INICIA un bloque
Fila 9:  RC/UO | Suministro | Descripción(C:G fusionadas) | UM | Cantidad | Costo Unit | Costo Total | % Listado
Fila 10: Brigada: 001 MIPYME
Fila 11: Etapa: 1002 Trabajos preliminares
Filas:   060313 (renglón certificable)  |  087331+0000001101 (suministro anidado)
         "Total del RC / UO:"           ← sub-total con suministros
         "Total Etapa o Especialidad:"  ← SOLO renglones
         "Total Brigada:" / "Total del Listado de Cantidades:" / "Total General:"
Fila final: Leyenda: * Renglón Constructivo con alguna modificación…
```

**Descubrimientos críticos (validados con números):**

1. **Un archivo puede tener VARIOS listados**: el contrato tiene 2 ("Puente
   sobre el Mar" 16.28M + "Ranchon" 8.79M); el suplemento 1 tiene 8 listados
   (Fosa, Registro No 1, Registro No 2, Instalación Sanitaria Exterior, Red
   Hidráulica Exterior, Electricidad Exterior, Reparación de Barandas,
   Reforzamiento de la Estructura del puente); el suplemento 2 tiene 8
   ("Suplemento X").
2. **Semántica de totales**: "Total Etapa" suma solo renglones; "Total General
   (Obra)" suma renglones + suministros. Verificado: contrato = 171 RCs
   (5,395,019.50) + 157 suministros (19,879,526.07) = 25,274,545.57 = Total
   General Obra del archivo (exacto a ±2 centavos). Los suministros son
   materiales caros (tornillo de cobre 60 CUP/u, cemento 20000 CUP/sc).
3. **Códigos**: RC/UO = exactamente 6 dígitos; suministro = 7-10 dígitos en la
   columna B. Descripciones llevan `*` inicial ("* DE TABLAZON…").
4. **Cantidades de certificación**: ACUMULADAS (semántica PRECONS), no
   incrementales.

### 4. Bugs de dominio encontrados y corregidos durante el E2E

1. **Matching por código+etapa fallaba**: la certificación de prueba traía una
   etapa ("Certificacion") distinta a la del presupuesto → 93 actividades "no
   encontradas". Además el mismo código RC aparece en varios listados (Puente +
   Ranchon). **Solución definitiva**: la clave canónica de una actividad es SOLO
   su código RC (`keyPartida` en `src/domain/motor.ts`); el techo del
   inversionista por actividad = suma de todos los volúmenes con ese código en
   la obra (contrato + suplementos). Resultado: 0 no encontradas, 2 excesos
   correctos en la certificación de prueba.
2. **Totales multi-listado**: "Total General" aparece una vez POR LISTADO; hay
   que SUMARLOS. Preferir "Total General Obra" cuando existe.
3. **`cab.constructor` colisiona** con `Object.prototype.constructor` →
   renombrado a `constructora` en el tipo de cabecera.
4. **RC de "4-8 dígitos" era demasiado laxo**: el criterio correcto es
   exactamente 6 dígitos (los códigos de suministro tienen 7-10).

### 5. Verificación E2E con navegador headless (agent-browser)

Flujo completo ejecutado contra el build de producción (`vite preview`):

1. Splash → dashboard vacío → "Nueva obra" → formulario → obra **Hotel Colony**
   creada (badge sync: "1 pendiente" — cola offline funcionando).
2. Wizard importación → tipo "Presupuesto de contrato" → upload del Excel real →
   preview detectó: constructor Mipyme Los Velazquez, obra Hotel Colony,
   171 renglones, 157 suministros, 13 etapas, 2 listados → confirmar →
   **25,274,545.57 CUP aplicados** (coincide con Total General Obra del archivo).
3. Suplemento 1 → 8 listados detectados, metadatos prellenados (No. 1, "Fosa") →
   descripción ajustada → **3,473,403.81 CUP adicionados** (= Total General).
4. Certificación de prueba (generada por script con 3 actividades al 150% y el
   resto al 60%) → análisis: **171 líneas, 0 no presupuestadas, 2 actividades
   en exceso por 7,031.27 CUP** → confirmar → saldos descontados: ejecución
   12.0% (3,447,056.17 / 28,747,949.39), saldo por certificar 25,300,893.22 CUP.
5. Persistencia verificada tras reload (IndexedDB) y badge de sincronización
   contando ops pendientes (330 → 596 → 768).

Capturas en `docs/img/`: splash, dashboard, obra-resumen, obra-partidas,
obra-excedidas.

### 6. Estado de tests al cierre de sesión

- `tests/parser.test.ts`: **16/16** (utilidades, contrato real, suplemento 1
  real con 8 listados, suplemento 2 real, robustez).
- `tests/motor.test.ts`: **8/8** (agrupación, saldos, excesos con acumuladas,
  no encontradas, resumen).
- `npm run typecheck`: limpio. `npm run build`: OK (237 KB gzip).

### 7. Pendientes para la próxima sesión

- [ ] Importar el presupuesto de la PRIMERA CERTIFICACIÓN real cuando el
      usuario la comparta (dijo que la pasaría al terminar la sesión).
- [ ] Verificar el deploy en vivo (Vercel + migración de `api/schema.sql` a
      Neon) y probar sincronización real entre dos navegadores.
- [ ] Considerar exportación de informes (PDF/Excel) del estado de la obra.
- [ ] Rotar los tokens (GitHub, Vercel, Neon) cuando el usuario lo confirme.

### 8. Despliegue en producción (mismo día)

- **Neon**: esquema `api/schema.sql` aplicado (6 tablas: obras, partidas,
  suplementos, certificaciones, lineas_cert, sync_log).
- **Vercel**: proyecto `control-obra-cuba` (prj_EQRiYFLGANJT7EyKS4iOS3rvPFLF)
  enlazado al repo GitHub. `DATABASE_URL` configurada (production + preview).
  **URL de producción: https://control-obra-cuba.vercel.app**
- **Fix del deploy**: `runtime` válido es `"nodejs"` (no `"node"`) — commit f187d0b.
- **Secrets de GitHub configurados**: VERCEL_TOKEN, VERCEL_ORG_ID,
  VERCEL_PROJECT_ID → CI (tests+build) y CD (deploy) automáticos en cada push a main.
- **E2E de sync en vivo verificado**: push de obra de prueba → applied; pull →
  la devuelve; delete → aplicado. Idempotencia por opId confirmada.
- PWA verificada en producción (manifest 200, sw.js 200).

---

## Sesión 2 — 3 de diciembre de 2026 (tarde) · Primera certificación real

**Entrada**: el usuario compartió `Certificacion 1.xlsx` — la primera
certificación real del constructor (Hotel Colony, periodo 01/08/2026 al
03/08/2026, 6 listados: Puente sobre el Mar, Suplemento No 1, Fosa, Registro
No 1, Registro No 2, Instalación Sanitaria Exterior).

### 1. Descubrimiento: las CERTIFICACIONES usan otro dialecto PRECONS

Diferencias encontradas frente a los presupuestos (todas soportadas ya):

| Aspecto | Presupuesto | Certificación |
|---|---|---|
| Agrupador de etapa | `Etapa: 1002 Trabajos preliminares` | `Especialidad : 1002 Trabajos preliminares` |
| Cabecera de código | `RC/UO` | `RC / UO` (con espacios — similarity lo tolera) |
| Columna Cantidad | I | J (una corrida) |
| Columna Costo Total | K | L |
| Total general | `Total General Obra` | `Total de los Listados de Cantidades :` |
| Periodo | — | `Desde : 01/08/2026` / `Hasta : 03/08/2026` |
| Suministros | código de 7-10 dígitos | código O NOMBRE propio (`Floordek17`, `Sellador` con código) |
| Constructor | en cabecera | NO viene (no pasa nada) |

Cambio de parser clave: una fila es SUMINISTRO si la columna B tiene
**cualquier valor** (no solo código numérico) — `Floordek17` es un suministro
con nombre propio bajo el RC 063126.

### 2. Cambios de código

1. `parser.ts`: `Especialidad :` como etapa; `Total de los Listados de
   Cantidades` como total general; captura `Desde`/`Hasta` (fecha/periodo);
   criterio de suministro "col B no vacía" (nombres propios incluidos).
2. `views/ObraDetalle.tsx`: fix stale-closure — el `useEffect` usaba el estado
   `certs` (aún vacío en la primera pasada) para cargar las líneas
   certificadas, así que la tabla de partidas mostraba certificado 0 hasta
   recargar. Ahora usa la variable local `certificaciones` recién obtenida.
3. Tests: +5 del fixture real `Certificacion 1 real.xlsx` (29/29 en total).

### 3. E2E con los 4 archivos reales (navegador headless)

Flujo completo desde cero: registrar obra → importar Contrato (25,274,545.57) →
Suplemento 1 (3,473,403.81) → Suplemento 2 (887,982.27) → Certificación 1.

**Análisis de la Certificación 1:**

- 93 líneas certificadas (renglones) por **4,643,566.79 CUP** + 89 suministros
  por 6,385,694.29 CUP = 11,029,261.08 CUP — **cuadra exacto con el total del
  archivo**.
- **0 actividades en exceso** y **0 no presupuestadas** con los 3 presupuestos
  importados. (Verificado además con script independiente: contra
  contrato+supl1 habría 8 códigos excedidos, pero el suplemento 2 cubre todos.
  Sin el supl 2 la app habría alertado correctamente.)
- Saldos descontados: ejecución 15.7% (4,643,566.79 / 29,635,931.66), saldo
  por certificar 24,992,364.87 CUP. Aritmética verificada de forma
  independiente en Python.
- Tabla de partidas: 133 partidas, 50 con certificado, 5 al tope (≥95%),
  0 excedidas. Spot-check 060313: techo 383.2 m (50 contrato + 314.2 supl 1 +
  19 contrato Ranchón) − 50 certificado = saldo 333.2 m (13.0%).

### 4. Pendientes

- [ ] Sincronizar los datos de esta obra de prueba a Neon (están en IndexedDB
      local del navegador de pruebas; la app real del usuario sincroniza sola).
- [ ] Importar en producción los presupuestos/certificación reales cuando el
      usuario lo haga desde su navegador (o automático al abrir la app).

---

## Sesión 3 — 4 de diciembre de 2026 · Saldos con suministros, tabla normativa y editar/borrar

**Entrada del usuario**: (1) los saldos de la certificación no cuadraban con la
sumatoria real, (2) pedido de botones editar/borrar para obras, suplementos y
certificaciones, (3) nueva "Tabla contrato.xlsx": hoja resumen normativa con
los conceptos 1-23, para comparar los valores contra certificaciones y detectar
cuando algo está "pasado".

### 1. Bug de saldos (el hallazgo importante)

El total real de la Certificación 1 es **11,029,261.08 CUP** (93 renglones =
4,643,566.79 + 89 suministros = 6,385,694.29), pero la app guardaba como
montoCUP solo los renglones (4.64M) mientras el presupuesto SÍ sumaba
suministros → certificado 15.7% y saldo incoherente. Además
`agruparPartidas` sumaba las cantidades de los SUMINISTROS a los techos de los
códigos RC (80 códigos con techo inflado, p.ej. 063126: 1,870 en vez de 1,411).

**Corrección de modelo** (regla 3 de dominio refinada):
- Los suministros se importan como partidas con `cantidad = 0`: no inflan
  techos pero conservan su importe (el valor del contrato los incluye).
- `montoCUP` de suplementos y certificaciones = renglones + suministros;
  `montoRenglonesCUP` guarda el desglose.
- `AnalisisCertificacion` ahora trae `valorTotalCUP`, `valorSuministrosCUP` y
  `nLineasSuministro`; las líneas de suministro se guardan en `lineasCert`
  (con `codigoSuministro`) pero quedan fuera del análisis por actividad.
- `resumirObra` certifica acumulado con montos totales → ejecución real 37.2%.

Números verificados con los 4 archivos reales (cálculo independiente en
Python + UI): presupuesto 29,635,931.65 = contrato 25,274,545.57 + supl1
3,473,403.81 + supl2 887,982.27; certificado 11,029,261.08; saldo
18,606,670.58.

### 2. Tabla normativa (hoja resumen del constructor)

Nuevo tipo de documento "Tabla normativa": parsea los conceptos 1-23 (No. |
Conceptos | Importe CUP, con subconceptos 10.4, 4.18.1…). Se guardan en la
nueva tabla `conceptosNormativa` (Dexie v2 + Neon). El control clave: el
**concepto 17 "Precio del Servicio de Construcción"** (45,163,583.96 CUP en el
contrato real) es el tope de facturación — al importar cada certificación la
app compara el certificado acumulado contra ese tope y alerta "PASADO por X
CUP" si se supera. Pestaña "Normativa" en la obra con la tabla completa y la
barra de consumo; aviso también en el Resumen y en el análisis previo a
confirmar una certificación.

### 3. Editar y borrar

- **Obra**: botones editar (modal con todos los campos) y borrar (modal de
  confirmación que exige escribir ELIMINAR; soft-delete en cascada de
  partidas, suplementos, certificaciones, líneas y conceptos + encolado sync).
- **Suplemento**: editar nº/descripción; borrar devuelve los volúmenes al
  presupuesto (soft-delete de sus partidas, ajuste de montoSuplementosCUP de
  la obra). Probado E2E: borrar supl 1 → presupuesto 26,162,527.84 y saldo
  15,133,266.77 (aritmética verificada); reimportado después sin problemas.
- **Certificación**: editar nº/periodo; borrar ya existía (devuelve saldos).
- Contrato: se sigue protegiendo contra reimportación (hay que borrar la obra
  o hacerlo a propósito); edición de metadatos de obra disponible.

### 4. Infraestructura

- Dexie v2 (`conceptosNormativa`), `api/schema.sql` con `conceptos_normativa`
  + ALTERs (monto_renglones_cup, codigo_suministro en lineas_cert).
- push/pull con la entidad `conceptoNormativo`; pull mergea con LWW.
- Tests: 40/40 (5 nuevos de parser normativa con la tabla real + tests de
  valor total/suministros y comparación normativa en motor).

### 5. Pendientes

- [ ] Aplicar `api/schema.sql` en Neon tras el deploy (conceptos_normativa).
- [ ] Cuando el constructor entregue las tablas resumen de los suplementos,
      importarlas (origenDocumento por documento) y comparar subconceptos
      (materiales 1.1, mano de obra 2.1…) contra lo certificado.

---

## Sesión 4 — 4 de diciembre de 2026 · Diálogo de novedades por versión

**Pedido**: al lanzar cada cambio/versión nueva, mostrar un diálogo amistoso
y profesional de actualización.

**Implementación**:
- `src/changelog.ts`: fuente de verdad — `APP_VERSION` ('1.2.0') +
  `CHANGELOG` (historial ordenado, la más reciente primero) + helpers semver
  (`parseVersion`, `esVersionMayor`, `novedadesDesde`) + persistencia en
  localStorage (`control-obra:version-vista`).
- `src/views/NovedadesDialog.tsx`: diálogo glass con cabecera "¡Aplicación
  actualizada!", versión + fecha, lista de novedades con checks, "detalles
  técnicos" colapsados, historial de versiones anteriores colapsado, botón
  "Entendido, ¡a seguir construyendo! 🏗️". Cierra con Escape, click fuera o
  la X. Hook `useNovedades()` lo abre automáticamente 2.3s tras el arranque
  SOLO si `APP_VERSION > versionVista` y marca la versión como vista.
- Integración doble: a nivel `App.tsx` (auto-apertura única por versión) y
  chip `v1.2.0` en el `TopBar` que reabre el diálogo a demanda (todo el
  historial visible ahí).
- Historial incluido: v1.0.0 (primera versión), v1.1.0 (certificaciones
  reales + sync), v1.2.0 (saldos con suministros + normativa + edición).

**Regla de release** (añadida a AGENTS.md §6.9): todo cambio desplegable
lleva bump de `APP_VERSION` + entrada en `CHANGELOG` con novedades en
lenguaje de usuario (1-3 líneas por ítem). Los tests de changelog.test.ts
verifican orden, formato y que la primera entrada coincide con APP_VERSION.

**Verificación E2E** (vite preview + agent-browser): aparece en primera
visita, no reaparece al recargar, chip reabre, Escape cierra. 50/50 tests,
typecheck y build verdes.

---

## Sesión 5 — 4 de diciembre de 2026 · Fix: cola de sync interminable al eliminar obra (v1.2.1)

**Síntoma reportado**: al eliminar una obra quedaban 93 operaciones "enganchadas"
en el diálogo de sincronización que nunca se quitaban.

**Diagnóstico** (reproducido contra producción con curl/python):
1. La cola se enviaba en orden de opId (uuid aleatorio) → el DELETE de la obra
   llegaba al servidor ANTES que los upserts de sus partidas/líneas → los hijos
   quedaban huérfanos → `violates foreign key constraint` en cada reintento.
2. `refreshPending()` contaba TODAS las `failed` sin filtrar por `attempts < 5`:
   las ops agotadas dejaban de enviarse pero seguían inflando el badge eternamente.
3. Bug colateral descubierto: `lineas_cert` NO tiene columna `rev` y el check LWW
   la consultaba igual → las líneas de certificación NUNCA sincronizaron.
4. El delete del servidor era hard-DELETE → el borrado nunca se propagaba a
   otros dispositivos vía pull.

**Fixes** (cliente `src/sync/`):
- `orden.ts` (nuevo): orden de la cola por jerarquía FK — deletes hijos→padres,
  upserts padres→hijos. Testeado en `tests/orden-sync.test.ts` (7 tests).
- `engine.ts`: push ordena con `ordenarOps`; purga ops `failed` con intentos
  agotados (el badge solo cuenta reintentables); recupera ops trabadas en
  `syncing` (app cerrada a mitad de push); al recibir una certificación
  eliminada por pull, borra también sus líneas locales.
- `Obras.tsx`: tras eliminar obra dispara `sincronizar()` inmediato.

**Fixes** (servidor `api/sync/push.ts`):
- Ordena las ops del lote con la misma jerarquía FK (doble defensa).
- Idempotencia real: consulta sync_log ANTES de ejecutar (antes re-ejecutaba
  el DELETE en cada reintento del mismo opId).
- Delete = soft-delete (`deleted=1, rev+1`) → el pull propaga borrados a otros
  dispositivos. `lineas_cert` (sin rev/deleted) se purga físicamente.
- Upserts huérfanos (padre eliminado/inexistente) se descartan como `skipped`
  en vez de fallar por FK para siempre — es lo que sana la cola del usuario.
- No consulta `rev` para `lineaCert` (fix del bug 3).

**Esquema** (`api/schema.sql` v3, aplicado en Neon via endpoint temporal):
- UNIQUE(obra_id, numero) → índices parciales WHERE deleted=0 (permiten
  borrar y re-crear el mismo número).

**Sanidad de data**: las ~93 ops reales del usuario se limpiarán solas al
abrir la app: 1 intento más con el servidor nuevo (que ahora descarta
huérfanos) y la purga de agotadas se encarga del resto.

---

## Sesión 6 — 8 de diciembre de 2026 · Configuración, verificación retroactiva y estadísticas (v1.3.0)

**Pedido del propietario** (3 funciones + extras):
1. Módulo de configuración global: obras, constructores, objetos de obra…
   como listas desplegables al crear registros.
2. Certificación presentada ANTES de suplementos posteriores debe
   descontarse y verificarse contra esos suplementos.
3. Diferenciar suministros de códigos de actividades, usando el código de
   ~10 dígitos con que PRECONS los identifica.
Extras: importador que detecta el tipo de documento solo y avisa si el
constructor no coincide; pestaña Estadísticas (evolución, ejecución por
etapa, top saldos/excesos); tablas con totales y porcentajes.

### Función 1 — Módulo de Configuración (#/config)

- `src/shared/types.ts`: entidad `ConfigItem` (tipo: constructor/objetoObra/
  ubicacion/inversionista) + `TipoCatalogo`. Entidad GLOBAL (sin obraId).
- `src/db.ts` v3: tabla `configItems` (índices tipo, valor).
- `src/domain/catalogo.ts` (nuevo): CRUD + `valoresSugeridos(tipo)` (une
  catálogo + valores ya usados en obras vivas) + APRENDIZAJE AUTOMÁTICO:
  `aprenderDeObra()` incorpora al catálogo cualquier valor nuevo escrito al
  registrar/editar una obra (deduplica por valor normalizado).
- `src/views/Configuracion.tsx` (nuevo): pestañas por tipo de catálogo, alta/
  edición/borrado con conteo de usos ("usado en N obras"), descripción
  opcional. Acceso desde el dashboard de obras (botón "Configuración").
- `ObraNueva.tsx` + modal de edición en `Obras.tsx`: los campos constructor,
  objeto de obra, ubicación e inversionista usan `<datalist>` → texto libre
  CON desplegable; al guardar, la app aprende los valores nuevos.
- Sync completo de `configItem`: `sync/orden.ts` (rank 0), `sync/engine.ts`
  (merge pull), `api/sync/push.ts` + `pull.ts` (tabla `config_items`),
  `api/schema.sql` v4 (sin FK, sin UNIQUE: lectura deduplica, LWW no falla).

### Función 2 — Reanálisis retroactivo (regla de negocio 5)

- `src/importador/orquestador.ts`: `reanalizarCertificacionesObra(obraId)` —
  recorre las certificaciones vivas de la obra EN ORDEN de fecha/registro y:
  1. RE-MATCHEA líneas huérfanas (su código RC pudo llegar con un suplemento
     posterior a la certificación).
  2. Re-congela el snapshot `analisis` de cada certificación contra el
     presupuesto VIGENTE (contrato + TODOS los suplementos vivos).
  3. Recalcula acumulados previos línea a línea (las cantidades PRECONS son
     acumuladas: el delta de cada certificación depende de las anteriores).
- Se dispara tras: importar contrato, importar/eliminar suplemento, importar/
  eliminar normativa, eliminar certificación. Devuelve certs y líneas
  cambiadas → la vista las encola al sync.
- Testeado en `tests/motor.test.ts` (escenario: contrato → certificación con
  código inexistente → suplemento que lo trae → la certificación se re-matchea
  y el exceso se re-calcula contra el techo nuevo).

### Función 3 — Suministros diferenciados (código 10 dígitos)

- `src/importador/parser.ts`: `normalizarCodigoSuministro()` — Excel pierde
  los ceros a la izquierda ("0000001101" → 1101): si la celda trae 1-10
  dígitos se rellena a 10. Identificadores con letras se conservan tal cual.
- `ObraDetalle.tsx` (pestaña Partidas): los suministros se muestran ANIDADOS
  bajo su renglón RC con badge "SUM" y el código de 10 dígitos; los renglones
  RC/UO llevan su código de 6. Totales al pie (renglones vs suministros).
- Regla intacta: solo RC/UO son certificables; los suministros importan para
  el valor del contrato pero no inflan techos.

### Extras — Importador inteligente + Estadísticas

- Detección automática de tipo: `detectarTipoDocumento()` en parser (dialecto
  certificación/cabecera "Hasta"/menciones "Suplemento") → el wizard sugiere
  el tipo y muestra el motivo; el usuario puede corregir. Avisos si el
  constructor/obra del Excel no coincide con el de la obra registrada.
- Pestaña Estadísticas (`ObraDetalle.tsx`): evolución acumulada por
  certificación (tabla), ejecución por etapa (% sobre presupuesto), top 10
  saldos por certificar, top excesos, concentración por etapa. Tabla
  normativa con % por concepto y totales al pie. Todas las tablas de la app
  ganan fila de totales y columnas de porcentaje.

### Verificación

72/72 tests (15 nuevos: parser 35, motor 17, orden 10, changelog 10),
typecheck y build verdes. Esquema v4 aplicado en Neon mediante endpoint
temporal `api/migrar-v4.ts` (eliminado en el commit siguiente, patrón v3).

**Verificación de producción** (post-deploy, 2026-12-08):
- `GET /api/sync/pull` → HTTP 200 en 2.7s; devuelve `configItems` (tabla
  `config_items` viva en Neon) con 1 ítem ya sincronizado desde producción,
  junto a 2 obras, 665 partidas, 2 suplementos y 4 certificaciones.
- Bundle servido `index-DSMl0lbw.js` idéntico al build local; contiene
  `1.3.0` y el módulo de Configuración.
- CI #15 y CD #15 en verde (commit `022bad6`): main desplegado completo.

---

## Sesión 7 — 8 de diciembre de 2026 · Exportación, alertas al límite y gráficos (v1.4.0)

**Pedido del propietario** (tercera ronda de pulido):
1. Exportar la hoja de resumen a Excel/PDF para imprimir.
2. Alertas de actividades cerca del techo (ej. >90%).
3. Gráficos de barras en Estadísticas.

### Función 1 — Exportación de la hoja de resumen

- **Excel** (`src/domain/exportar.ts`): workbook SheetJS con 5 hojas —
  Resumen (datos de obra + presupuesto + certificaciones + control),
  Saldos (una fila por actividad + TOTAL con %), Alertas (excedidas +
  al límite), Certificaciones (filas + TOTAL) y Normativa (solo si hay
  conceptos). Formatos de celda (moneda/cantidades/%), autofiltro en
  Saldos, nombre «Hoja de resumen - Obra - fecha.xlsx». Los constructores
  `aoa*` son funciones puras testeables; solo `exportarObraExcel` toca
  el navegador. Botón «Exportar Excel» en la cabecera de la obra.
- **PDF/papel** (`src/views/ReporteImprimible.tsx`, ruta `#/obras/:id/reporte`):
  tema papel `.reporte-hoja` con 5 bloques (presupuesto, control de techos,
  saldos completos, certificaciones, normativa) y totales. `@media print`
  oculta la toolbar (`.no-print`) y limpia el fondo glass. Verificado con
  el pipeline real de impresión de Chromium (PDF sin toolbar, contenido
  completo) y a 375px (tablas envueltas en overflow-x).

### Función 2 — Alertas al límite del techo (≥90%)

- Motor: `UMBRAL_AL_LIMITE_PCT=90`, `detectarCercaDeTecho` (≥90% con
  certificado>0, sin exceder), `estadoActividad` (Excedida/Al límite/Saldo)
  y `resumirAlertas` (excedidas + alLimite + pendienteAlLimiteCUP).
- UI: banner ámbar desplegable en Resumen; badge «Al límite» y filtro
  «Solo al límite» en Partidas (el antiguo «Al tope» ≥95 se alineó a 90);
  KPI + tabla dedicada en Estadísticas; hoja «Alertas» en el Excel y
  bloque «Control de techos» en el reporte imprimible.

### Función 3 — Gráfico de evolución en Estadísticas

- `GraficoEvolucion`: SVG sin dependencias (viewBox 720×240) — barras por
  certificación (gradiente sky, tooltips con valor y acumulado) + línea
  punteada ámbar del certificado acumulado, guías de eje compactas (k/M),
  escala común barra/línea. Reemplaza el bloque de barras div-based.

### Verificación

- 86/86 tests (14 nuevos en `tests/alertas-export.test.ts`: 6 de motor
  sobre 5 actividades con 95/89/120/100/0% + 8 de exportación).
  Typecheck y build verdes.
- **E2E con agent-browser** sobre `vite preview` + fixtures reales:
  registro de obra → diálogo de novedades v1.4.0 aparece y cierra →
  importar contrato (331 partidas) → importar Certificación 1 real
  (35 actividades excedidas detectadas) → banner «5 actividades al
  límite» con tabla desplegable → Estadísticas con SVG y sección al
  límite → reporte imprimible → **descarga real del Excel verificada**
  (4 hojas, cifras exactas 25,274,545.57 / 11,029,261.08, 6 excedidas
  + 5 al límite, 93 actividades + TOTAL) → PDF de Chromium sin toolbar
  → 375px sin overflow. Consola sin errores.

**Verificación de producción** (post-deploy, 2026-12-08):
- CI #17 y CD #17 en verde (commit `e691b53`).
- Bundle servido `index-DjQLW7L1.js` idéntico al build local; contiene
  `v1.4.0` y los módulos Exportar Excel / Hoja de resumen.
- API `/api/sync/pull` → HTTP 200.
