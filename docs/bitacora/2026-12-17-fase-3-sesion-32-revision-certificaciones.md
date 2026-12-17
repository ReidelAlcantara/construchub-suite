# Bitácora · Fase 3 · Sesión 32 — 2026-12-17

## Revisión de lo certificado: actividades sin contrato visibles y consolidadas (EJECUTADA)

**Contexto.** Reporte del propietario: al importar una certificación,
las estadísticas de actividades contratadas/pasadas y sin contratar
salen correctas, pero «la información de actividades no contratadas
no la puedo revisar». Encargo: revisar y perfeccionar presentación,
visualización y revisión de estos datos, «y otros más que enriquezcan
la app».

**Diagnóstico (el dato nunca se perdió).** El importador ya guardaba
todo: cada fila del certificado va a `lineasCert` con `partidaId=null`
cuando no matchea presupuesto, y el resumen congelado
(`cert.analisis.noEncontradas`) trae código/descripción/cantidad/
importe. El problema era de VISTA: la pestaña Certificaciones solo
mostraba el número en un MiniStat y un `<details>` para las
excedidas — las sin contrato no tenían desglose, ni tabla, ni
exportación. Ni el wizard (lista mínima de 40px) ni el Excel (sin
hoja propia) ofrecían revisión posterior.

**Estado:** cerrada; 9 tests nuevos, suite completa en verde (396
tests + typecheck + builds), PR con CI verde y fusionado.

### Qué se hizo

1. **Dominio puro (`src/domain/desglose-cert.ts`, exportado en la
   superficie del módulo).** `clasificarLineasCert` desglosa UNA
   certificación en contratadas / excedidas / no contratadas /
   suministros; `consolidarNoContratadas` agrupa por código las sin
   contrato de TODA la obra. Decisiones de diseño:
   - **Unidad = actividad (código RC)**, igual que el motor: techo =
     contrato+suplementos del código (`agruparPartidas`), acumulado =
     todas las certificaciones. Las filas del Excel con el mismo
     código se agrupan (nLineas) — los conteos coinciden con
     nActividadesExceso/noEncontradas del análisis congelado y el
     exceso jamás se cuenta doble. Se descubrió en el test: con dos
     filas del mismo código (30+80 contra techo 100) la clasificación
     línea a línea daba 2 «excedidas» y exceso doble; agrupando da 1
     actividad excedida con 10 de exceso — la semántica del motor.
   - **Exceso acotado** a lo certificado en esta cert (`min(cantidad,
     acumulado−techo)`): si el exceso empezó en certs anteriores,
     toda la línea actual es exceso; si lo cubre parcialmente, solo
     la parte fuera del techo.
   - Épsilon 1e-9 para comparaciones de punto flotante (cantidades
     PRECONS con decimales).

2. **UI de la pestaña Certificaciones (ObraDetalle).**
   - **Consolidado de obra** arriba: tarjeta ámbar con el valor total
     sin contrato y la tabla por código (cantidad acumulada, precio,
     importe, en qué certs aparece), ordenada por mayor riesgo.
   - **Desglose por certificación** (botón «Ver detalle completo»
     con resumen de conteos antes de abrir): grupo **sin contrato**
     abierto por defecto con guía («verifica si falta un suplemento
     o el código está mal»), grupo **excedidas** con contratado/
     acumulado/certifica-ahora/exceso, grupo **contratadas** con
     restante del techo, grupo **suministros** con su renglón padre.
   - MiniStat «No presupuestadas» muestra ahora también el valor en
     CUP; «Líneas certificadas» corrige el conteo (sumaba solo
     renglones, no suministros: `nLineas + nLineasSuministro`).
   - En `borrar` se leyó `lineasBorradas` (evita la sombra del
     prop `lineas` del componente).

3. **Wizard de importación (paso 3 + éxito).** Las no presupuestadas
   pasan de lista mínima a **tabla completa** (código, descripción,
   cantidad, importe) con valor total destacado y destino de revisión
   posterior; la pantalla de éxito avisa también de las sin contrato
   (antes solo de excesos).

4. **Exportación Excel.** Hoja nueva **«No contratadas»** con el
   consolidado (autofiltro, formato monetario, TOTAL); solo se crea
   si la obra tiene el problema (obras sanas → informe idéntico a
   hoy). `construirWorkbook`/`exportarObraExcel` ganan `lineas`
   opcional — retrocompatible. El botón de la vista pasa `lineas`.

5. **Versionado y diálogo de novedades.** APP_VERSION 1.5.0 → 1.6.0
   con entrada de changelog visible al usuario; app control-obra
   1.0.0 → 1.6.0, paquete modulo-controlobra 0.1.0 → 0.2.0, monorepo
   0.30.1 → 0.31.0 (MINOR: nueva capacidad de revisión, sin cambios
   de esquema ni de sync).

### Evidencia

- **Tests nuevos (9):** `desglose-cert.test.ts` (7): separación por
  categorías con agrupación por código, actividad dentro de techo,
  líneas de otras certs ignoradas (acumulado sí las cuenta), exceso
  heredado de certs anteriores, techo contrato+suplemento,
  consolidado por código con certs de aparición, vacío sin problema.
  `alertas-export.test.ts` (+2): `aoaNoContratadas` null sin
  problema (hoja omitida) y consolidado con orden por importe y
  TOTAL. Suite completa: **396 tests** en verde (147 en control-obra).
- **Typecheck del monorepo** sin errores; **builds de producción**
  de control-obra y plataforma en verde (plataforma con secretos
  dummy de la CI; guard de prerender intacto).
- Sin migraciones, sin cambios de esquema, sin nuevas dependencias;
  el sync sube las mismas tablas (`lineaCert` ya viajaba).

### Riesgos y mitigaciones

- **Riesgo mayor (evitado): doble conteo del exceso** al clasificar
  línea a línea un código repetido en el Excel. Mitigado agrupando
  por actividad (semántica del motor) con test específico.
- **Discrepancia posible** entre el desglose calculado y el análisis
  congelado si se editan partidas tras importar: el desglose se
  calcula en vivo (los MiniStats siguen mostrando el congelado, como
  hasta ahora); ambos quedan alineados tras el reanálisis retroactivo
  que ya corre en cada borrado/edición.
- **Reversión:** la UI es aditiva; el dominio nuevo no lo usa nada
  previo. Quitar la tarjeta/desglose restaura el comportamiento
  anterior sin tocar datos.

### Desviación respecto al plan

Ninguna funcional del plan por fases; mejora encargada directamente
por el propietario sobre el flujo de certificaciones.
