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
