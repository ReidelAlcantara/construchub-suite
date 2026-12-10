# 📥 IMPORTADORES — Formato PRECONS III y matching

## El formato de los Excel (descubierto de los archivos reales)

Los presupuestos PRECONS III que exporta el sistema (contrato, suplementos y
certificaciones usan el mismo layout) tienen esta estructura:

```
   A            B                C…G (fusionada)     H      I         J          K          L
┌──────────────────────────┬──────────────────────────────────────────────────────────────┐
│ (fila 1)  "Presupuesto por Renglones Constructivos y Unidades de Obra"                   │
│ (fila 3)  "Constructor: Mipyme Los Velazquez. "                                           │
│ (fila 6)  "Obra : " │ "02603 Hotel Colony"                                                │
│ (fila 7)  "Listado de Cantidades : " │ "Puente sobre el Mar"   ← INICIA BLOQUE           │
│ (fila 9)  RC/UO │ Suministro │ Descripción │ UM │ Cantidad │ Costo Unit │ Costo Total │ %│
│ (fila 10) "Brigada:" │ "001" │ "MIPYME"                                                   │
│ (fila 11) "Etapa:" │ "1002" │ "Trabajos preliminares"                                     │
│ (fila 12) 060313 │            │ * DE GUARDAPOLVOS… │ m │ 50 │ 221.72 │ 11086.05         │
│ (fila 13) 087331 │ 0000001101│ Tornillo de Cobre 2¨ │ u │ 1289 │ 50 │ 64450  ← suministro│
│ … renglones y suministros …                                                               │
│           "Total del RC / UO:"            (RC + sus suministros)                          │
│           "Total Etapa o Especialidad:"   (SOLO renglones)                                │
│           "Total Brigada:"                (todo lo anterior)                              │
│           "Total del Listado de Cantidades:"                                              │
│           "Total General:"                (POR LISTADO — puede repetirse)                 │
│ (final)   "Total General Obra"            (SUMA de todos los listados)                    │
│           "Leyenda: * Renglón Constructivo con alguna modificación…"                      │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

### Reglas detectadas

| Elemento | Criterio de detección |
|---|---|
| Renglón certificable (RC/UO) | Col A = **exactamente 6 dígitos**, col B sin código de suministro |
| Suministro anidado | Col A = código RC (6 dígitos) Y col B = **7-10 dígitos** |
| Nuevo listado | Fila que empieza por `Listado de Cantidades :` |
| Brigada | Fila que empieza por `Brigada:` (celdas: etiqueta, código, texto) |
| Etapa | Fila que empieza por `Etapa:` (código numérico opcional + texto) |
| Constructor / Obra | `Constructor: X` / `Obra : 02603 Hotel Colony` (el código puede ir en la misma celda o la siguiente; el parser une la fila) |
| Totales | Filas `Total …` se excluyen de datos y se usan para validación |
| Descripción | Puede caer en CUALQUIER columna del rango fusionado C:G → se escanea de C hasta UM |

### Semántica de totales (¡importante!)

- `Total Etapa o Especialidad:` = solo renglones.
- `Total del RC / UO:` = un renglón + sus suministros.
- `Total General:` = aparece UNA VEZ POR LISTADO → hay que sumarlos.
- `Total General Obra` = suma de todos los listados (preferir si existe).

Verificado con el contrato real: 171 RCs (5,395,019.50 CUP) + 157 suministros
(19,879,526.07 CUP) = **25,274,545.57 CUP** = Total General Obra del archivo.

## El parser inteligente (`src/importador/parser.ts`)

**No depende de posiciones fijas.** Pasos:

1. **Elección de hoja**: la hoja con más códigos RC en sus primeras 80 filas.
2. **Localización de cabeceras**: busca en las primeras 60 filas una celda con
   similitud Dice ≥ 0.7 contra `RC/UO`; a partir de ahí mapea cada columna por
   fuzzy matching contra `suministro`, `descripcion`, `um`, `cantidad`,
   `costo unit`, `costo total` (normalizando acentos y mayúsculas).
3. **Escaneo fila a fila desde la fila 1** (la cabecera Constructor/Obra está
   ANTES de la fila de cabeceras): clasifica cada fila en constructor, obra,
   listado, brigada, etapa, total, renglón, suministro o ignorada.
4. **Números**: acepta formato español (coma decimal) e inglés; toma el último
   separador como decimal.
5. **Validación**: suma renglones + suministros vs total de control con ±2%;
   si difiere, agrega advertencia visible en el preview (no bloquea: el usuario
   decide).

### Robustez ante variaciones

- Columnas en otro orden → fuzzy mapping las encuentra.
- Descripción en otra columna del rango fusionado → escaneo C→UM.
- Varios listados por archivo → bloques independientes con nombre.
- Celdas vacías / filas en blanco → se ignoran.
- Encabezado con typos ("Descripcíon", "Cantidades") → Dice ≥ 0.7 los tolera.

## Matching de certificaciones (`src/importador/orquestador.ts`)

Regla canónica: **una actividad = su código RC** (6 dígitos).

1. Se indexan las partidas certificables de la obra por código.
2. Cada línea de la certificación se matchea a la partida de su código (si hay
   varias con el mismo código — varios listados/etapas — el motor agrupa y
   **suma los volúmenes**: ese es el techo).
3. Las líneas sin código en el presupuesto van a **"actividades no
   presupuestadas"**: cuentan como exceso en valor completo y se listan aparte.

### Cálculo de exceso (cantidades ACUMULadas PRECONS)

```
acumuladoPrevio  = Σ cantidades de esa actividad en certificaciones anteriores
acumuladoAhora   = acumuladoPrevio + cantidadAcumulada_de_esta_cert
excesoCantidad   = max(0, acumuladoAhora − techo)
valorExceso      = excesoCantidad × precioUnitario_presupuestado
```

El análisis se **congela** en la certificación al confirmar (snapshot JSONB):
los informes históricos nunca cambian aunque se importen más datos después.

## Tipos de documento y su tratamiento

| Tipo | Validaciones | Efecto |
|---|---|---|
| `contrato` | Solo uno por obra (bloquea reimportar) | Crea partidas origen=contrato; actualiza montoContratoCUP |
| `suplemento` | Nº único creciente, descripción obligatoria | Crea partidas origen=suplemento N; actualiza montoSuplementosCUP |
| `certificacion` | Nº único, periodo obligatorio | Analiza excesos ANTES de guardar; descuenta saldos; congela snapshot |

---

## Anexo (Sesión 2): dialecto de las CERTIFICACIONES

Las certificaciones PRECONS III usan un layout primo pero NO idéntico al de
los presupuestos. El parser ya soporta ambos:

| Elemento | Presupuesto | Certificación |
|---|---|---|
| Etapa | `Etapa: 1002 Estructuras` | `Especialidad : 1201 Estructuras` |
| Cabecera código | `RC/UO` | `RC / UO` (con espacios) |
| Cantidad / CU / CT | columnas I / J / K | columnas J / K / L (corridas una) |
| Total global | `Total General Obra` | `Total de los Listados de Cantidades :` |
| Periodo | — | `Desde : 01/08/2026` y `Hasta : 03/08/2026` (parser lo captura) |
| Suministro (col B) | código 7-10 dígitos | código **o nombre propio** (`Floordek17`) |

**Criterio de suministro actualizado**: fila con código RC de 6 dígitos en la
columna A es SUMINISTRO si la columna B trae cualquier valor (numérico o
texto); es RENGLÓN certificable solo si B está vacía.

Validación con la certificación real del Hotel Colony: 93 renglones
(4,643,566.79 CUP) + 89 suministros (6,385,694.29 CUP) = 11,029,261.08 CUP
= total del archivo, exacto.

---

## Anexo (Sesión 3): tabla NORMATIVA (hoja resumen)

La "Tabla contrato.xlsx" del constructor es la **hoja resumen normativa** con
los conceptos 1-23 de la formación de precios (materiales, mano de obra,
equipos, gastos, utilidad, impuestos…). Formato:

```
Constructor: | Mipyme Los Velásquez. S.R.L.
Obra: | Reparación del Puente y Ranchón Hotel Colony
No. | Conceptos | (col vacía) | Importe (CUP)
1   | Materias primas y materiales ( 1.1 + 1.2 ) | | 20042193.44
    | 1.1 | Materiales entregados por el Constructor | | 20042193.44
17  | Precio del Servicio de Construcción ( suma de las filas 15 + 16 ) | | 45163583.96
```

- El nº de concepto puede estar en la col A o B (`1`, `10.4`, `4.18.1`).
- El importe es la última celda numérica de la fila.
- Detección: cabecera con "Conceptos" + "Importe" (fuzzy).
- Se usa como tope de control: concepto 17 = Precio del Servicio; si el
  certificado acumulado lo supera, la app alerta "pasado".

## Anexo (Sesión 3): cambio de semántica de suministros

- Partidas de suministro se guardan con **cantidad 0** (no certificables, no
  inflan techos) pero con su importe real (el valor del contrato los incluye).
- Certificaciones: `montoCUP` = renglones + suministros (total del archivo);
  `montoRenglonesCUP` = solo renglones. Las líneas de suministro se guardan
  con `codigoSuministro` para el desglose.

## Anexo (Sesión 6, v1.3.0): código de suministro a 10 dígitos y detección automática

**`normalizarCodigoSuministro`**: PRECONS identifica los suministros con un
código de ~10 dígitos ("0000001101"), pero Excel suele leerlo como número
(1101) y se pierden los ceros a la izquierda. Si la celda de suministro trae
solo dígitos (1-10) se rellena con ceros hasta 10; si trae letras (nombre de
material tipo "Floordek17", "Perfil Tabla") se conserva tal cual. El código
queda visible en la tabla de partidas al desplegar el renglón RC.

**`detectarTipoDocumento(parse, {tieneContrato})`** — el importador ya no
depende solo de lo que el usuario eligió:
- **certificacion**: total «de los Listados de Cantidades» (dialecto), fecha
  «Hasta :» en cabecera, o listado/bloque llamado «Certificacion …».
- **suplemento**: algún listado menciona «Suplemento», o la obra ya tiene
  presupuesto de contrato (un presupuesto adicional entonces es casi
  seguro un suplemento, pues el contrato es único por obra).
- **contrato**: el resto (primer presupuesto por renglones).

El wizard auto-selecciona el tipo detectado (confianza ≥0.85 o suplemento
por contexto) y muestra un aviso ambarillo si difiere de lo que el usuario
había elegido. Además cruza la cabecera del archivo contra la obra
registrada: si el constructor o el código de obra no coinciden, advierte
antes de confirmar.
