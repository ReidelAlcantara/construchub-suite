# Análisis del software PRECODI — base conceptual de PreconsNav

> **Fecha:** 2026-12-02 · **Sección:** 1 (Investigación y Propuesta) · **Fuentes:** 3 capturas de pantalla aportadas por el orquestador (archivadas junto a este documento).

## 1. Qué es PRECODI

PRECODI es un software cubano de escritorio (Windows, estética Delphi/VCL de los años 90/2000) hoy **descontinuado y desactualizado**, que organizaba la base de datos de precios unitarios de la construcción (PRECONS de su época) para los presupuestistas. Su valor no estaba en la tecnología, sino en el **modelo de organización de la información**, que es exactamente el que PreconsNav rescata y moderniza.

## 2. Estructura de la interfaz (transcripción fiel de las capturas)

La pantalla principal es un **explorador jerárquico en cascada (master-detail)** de cuatro paneles sincronizados, sin menús ni botones: toda la interacción es seleccionar filas y los paneles se filtran en cascada.

### Panel 1 — Sobre Grupo (izquierdo, maestro)
Columnas: `Cod` | `Sobre Grupo` — código de 2 dígitos (01–99). Lista completa visible en las capturas:

| Cod | Sobre Grupo (texto truncado por columna en el original) |
|---|---|
| 01 | MOVIMIENTO DE TIERRA Y TRABAJOS AUXILIARES |
| 02 | CIMENTACIONES ESPECIALES |
| 03 | ELEMENTOS DE LADRILLOS, BLOQUES Y PANELES |
| 04 | HORMIGON FUNDIDO IN SITU |
| 05 | IZAJE DE ELEMENTOS PREFABRICADOS DE HORMIGON Y DE … |
| 06 | ELEMENTOS ESTRUCTURALES DE MADERA |
| 07 | CARPINTERIA EN BLANCO |
| 08 | ELEMENTOS ESTRUCTURALES DE ACERO |
| 09 | CONSTRUCCIONES DE TALLER METALICAS O DE OTROS MATE… |
| 10 | TRANSPORTE VERTICAL EN EDIFICIOS |
| 11 | AISLAMIENTOS |
| 12 | CUBIERTAS |
| 13 | REVESTIMIENTOS |
| 14 | PISOS |
| 15 | CONDUCTOS TECNOLOG CHIMENEAS Y RECUBRIMIENTOS META… |
| 16 | CONDUCTOS EXTERIORES |
| 17 | CONDUCTOS INTERIORES |
| 18 | OTROS CONDUCTOS TECNOLOGICOS |
| 19 | EQUIPOS ESTATICOS |
| 20 | MONTAJE DE EQUIPOS DINAMICOS |
| 21 | MONTAJE DE MUEBLES, EQUIPOS INSTITUCIONALES Y CORR… |
| 22 | VIALES |
| 23 | PINTURA |
| 24 | REVERBERIA |
| 25 | EQUIPOS BASICOS ELECTRICOS |
| 26 | EQUIPOS COMPLEMENTARIOS ELECTRICOS Y DE INSTRUMENT… |
| 27 | CANALIZACIONES Y SOPORTES |
| 28 | CABLES ELECTRICOS |
| 29 | CONEXIONES Y TERMINACIONES |
| 30 | BARRAS DE ACERO PARA REFUERZO |
| 31 | ENCOFRADOS, FALSAS OBRAS Y OTROS TRABAJOS |
| 32 | AREAS VERDES |
| 33 | AIRE ACONDICIONADO |
| 34 | TRABAJOS DE REPARACION, RECONSTRUCC. Y MANTENIMIEN… |
| 35 | VIAS Y PUENTES FERROVIARIOS |
| 42 | PLANTA EXTERIOR |
| 43 | TELECOMUNICACIONES |
| 44 | PLANTA EXTERIOR DE RADIOCOMUNICACIONES |
| 45 | CABLE COAXIAL |
| 99 | . (registro de cierre/genérico) |

### Panel 2 — Grupo (central superior, filtrado por el Sobre Grupo)
Columnas: `Cod`/`CodG` | `Grupo` — código de 3 dígitos, primer dígito heredado del padre.
Ejemplos literales de las capturas:
- Sobre Grupo **01** → 011 TRABAJOS PRELIMINARES, 012 EXCAVACIONES, 013 EXCAVACIONES SUBTERRANEAS, 014 REHINCHOS O RELLENOS, 015 TERRAPLENES…, 016 CARGA Y ACARREO, 017 TRABAJOS EN POZOS, 018 TRABAJOS AUXILIARES, 019 REPARACIONES.
- Sobre Grupo **13** → 130 DEMOLICIONES O DESMONTAJES, 131 REVINCHES, 132 ENCHAPES, 133 COLOCACION DE ELEMENTOS ORNAMENTALES, 134 ESCALERAS Y SUS GUARDERAS, 135 POYOS DE VENTANAS, 136 OBRAS DE RESTAURACION, 137 OTROS REVESTIMIENTOS, 138 VARIOS, 139 REPARACIONES.
- Sobre Grupo **23** → 230 ELIMINAR PINTURAS, 231 DE AGUA, 232 EMULSIONADAS, 233 DE ACEITE, 234 AL BARNIZ, 235 ESPECIALES, 236 TRATAMIENTO O PREPARACION DE SUPERFICIES, 237 EN OBRAS MARITIMAS O FLUVIALES, 238 EN CHIMENEAS, 239 EN OBRAS DE RESTAURACION.

### Panel 3 — SubGrupo (derecho superior, filtrado por el Grupo)
Columnas: `CodS` | `SubGrupo` — código de 4 dígitos, prefijo heredado del padre.
Ejemplos literales:
- Grupo **011** → 0111 CHAPEA, 0112 DESBROCE, 0113 TALA DE ARBOLES, 0114 PARA LA CONSTRUCCION Y RECONSTRUCCION DRENAJE PARC…
- Grupo **130** → 1301 DEMOLICION TOTAL, 1302 DEMOLICION PARCIAL, 1303 DESMONTAJE, 1304 DESMONTAJE EN OBRAS DE RESTAURACION, 1308 DEMOLICION EN OBRAS DE RESTAURACION, 1309 VARIOS.
- Grupo **230** → 2301 CON REMOVEDOR, 2302 MEDIANTE RASPAO MANUAL, 2303 EN OBRAS DE RESTAURACION, 2304 DECAPAR CON SOPLETE.

### Panel 4 — Renglones (inferior, ocupa todo el ancho)
Columnas literales: `Código` | `Descripción` | `u/m` | `C. Directo` | `C.M` | `C.H` | `C.E`
Códigos de 5–6 dígitos que extienden el prefijo del SubGrupo. Ejemplos literales:

| Código | Descripción | u/m | C. Directo | C.M | C.H | C.E |
|---|---|---|---|---|---|---|
| 01111 | DE MANIGUA MANUAL | c2 | 4.0683 | 0 | 4.0683 | 0 |
| 01112 | DE MANIGUA LIGERA MECANIZADA | c2 | 0.6854 | 0 | 0.1001 | 0.5853 |
| 01121 | DE MANIGUA TUPIDA, MECANIZADA | c2 | 3.7620 | 0 | 1.528 | 2.234 |
| 01131 | DE VEGETACION MIXTA, MANUAL | c2 | 12.7397 | 0 | 12.7397 | 0 |
| 01141 | DE MARABU CLARO, MANUAL | c2 | 10.1803 | 0 | 10.1803 | 0 |
| 01142 | DE MARABU ESPESO, MANUAL | c2 | 13.7520 | 0 | 13.752 | 0 |
| 011151 | DE HIERBA CON MACHETE EN FAJA DE CARRETERA | c2 | 1.9100 | 0 | 1.91 | 0 |
| 011152 | DE HIERBA CON GUATACA | d2 | 1.1460 | 0 | 1.146 | 0 |
| 130101 | DE REPELLO MEDIANTE TECNICA DE ALPINISMO. | m2 | 6.8400 | 0 | 6.84 | 0 |
| 130111 | DE REPELLO EN TECHOS Y VIGAS | m2 | 0.7782 | 0 | 0.7782 | 0 |
| 130117 | DE MOLDURA HASTA 250 MM ESPESOR, HASTA 5 M DE ALTURA | ml | 2.9662 | 0 | 2.9662 | 0 |
| 130150 | DE ENCHAPE DE LOSAS DE BARRO | m2 | 0.7713 | 0 | 0.7713 | 0 |
| 230101 | EN ELEMENTOS VERTICALES | m2 | 0.8285 | 0.2173 | 0.6112 | 0 |
| 230102 | EN TECHOS | m2 | 1.4907 | 0.2173 | 1.2734 | 0 |

## 3. Reglas de codificación identificadas (validadas en las 3 capturas)

1. **Código jerárquico por prefijo:** cada nivel añade dígitos al código del padre.
   - Sobre Grupo: 2 dígitos (`01`…`99`)
   - Grupo: 3 dígitos, empieza con el código del Sobre Grupo (`13` → `130`…`139`)
   - SubGrupo: 4 dígitos, empieza con el código del Grupo (`130` → `1301`…`1309`)
   - Renglón: 5–7 dígitos, empieza con el código del SubGrupo (`2301` → `230101`, `230102`; `0111` → `01111`, `01112`, `011151`…)
2. **Alcance variable del código del renglón:** existen renglones de 5 dígitos (`01111`) y de 6+ (`011151`, `130101`); el sistema no asume longitud fija, solo el prefijo.
3. **Unidad de medida (u/m):** valores observados `m2`, `ml`, `c2`, `d2` (nomenclatura histórica: c2 ≈ 100 m², d2 ≈ 1000 m² — a confirmar con las tablas oficiales PRECONS III).
4. **Desglose de costos por renglón:** `C. Directo = C.M + C.H + C.E` (verificado en todas las filas transcritas; ejemplo 230101: 0.2173 + 0.6112 + 0 = 0.8285 ✓). C.M = materiales, C.H = mano de obra (hombre), C.E = equipo.
5. **Fila seleccionada en azul + marcador ▶** indicando la rama activa en cada nivel.

## 4. Qué conserva PreconsNav de PRECODI (y qué moderniza)

| Aspecto | PRECODI (original) | PreconsNav (moderno) |
|---|---|---|
| Jerarquía | Sobre Grupo → Grupo → SubGrupo → Renglón | **Idéntica** — es la esencia del concepto |
| Navegación | 4 paneles en cascada, solo clic | Cascada + **búsqueda global instantánea** + breadcrumbs + atajos de teclado |
| Datos | Precios desactualizados (PRECONS antiguo) | Base de datos PRECONS III (Res. 173/2025) actualizable |
| Plataforma | Windows 95/XP, un equipo | Web PWA + Telegram + Escritorio, offline-first |
| Actualización | Reinstalación manual | Sincronización por diffs versionados cuando hay red |
| Público | Usuario técnico avanzado | Cualquier presupuestista, con UI amigable y accesible |

## 5. Notas de lectura de las capturas

- Los textos de los paneles 1–3 están truncados por el ancho de columna en el original; los listados anteriores transcriben lo visible (las descripciones completas vienen de las tablas oficiales PRECONS III, que se cargarán como seed).
- Erratas del original conservadas solo como referencia: "REVISTIMIENTOS" (por REVESTIMIENTOS), "RASPAO" (por RASPADO), "REFUERZD" (por REFUERZO). En PreconsNav las descripciones se normalizan según las tablas oficiales vigentes.
- La fila `99 .` parece un registro de cierre/compatibilidad; se conservará en el seed si existe en las tablas oficiales.
