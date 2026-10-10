# ConstrucHub Desktop v1.0.3

Versión de mantenimiento del cliente de escritorio: el icono de la app vuelve a verse en todas las pantallas, el proyecto compila sin errores de tipos y las liberaciones futuras publican sus notas completas. Incluye, además, todo lo acumulado desde la v1.0.1 que ya venía en la v1.0.2.

## Correcciones

- **Icono de la app restaurado**: en la v1.0.2 el logo de ConstrucHub no se mostraba dentro de la propia app — la pantalla de bienvenida (splash) y el encabezado del panel principal apuntaban a un archivo de icono inexistente (`icon-192.svg`, cuando el asset incluido en el paquete es `icon-192.png`). El hueco aparecía como un marco brillante vacío al arrancar. Ahora el isotipo se muestra correctamente en el splash, en el panel, en el pie de la pantalla de acceso y donde sea que se usa el logo de la app.
- **Compilación limpia (0 errores de TypeScript)**: corregidos los 9 errores de tipos preexistentes del cliente de escritorio. Los viewmodels de **Cartas límites** y **Áreas de ejecución** importaban tipos desde rutas que solo existen en la versión web (`@/data/repositories/...`); esos DTO (`CartaLimiteDTO`, `CartaLimiteItemDTO`, `AreaEjecucionDTO`, `AreaCantidadDTO`) ahora viven en la capa de dominio del escritorio (`@/domain/types`) y el generador del PDF de cartas límites usa los mismos. Se añaden además los tipos de Node (`@types/node`) para tipar `process.env` y `node:url` de la configuración de Vite. Sin cambios de comportamiento: es robustez para el mantenimiento futuro.
- **Notas de lanzamiento reales**: el flujo de publicación de versiones localizaba mal el archivo de notas dentro del artefacto de compilación y publicaba las releases con un texto genérico. Corregido — desde esta v1.0.3, cada liberación publica sus notas completas en GitHub Releases y en el diálogo de auto-actualización.

## Qué trae desde la v1.0.2 (ya incluido)

- **Expediente digital e impreso del objeto de obra** en 5 fases del proceso inversionista cubano (Decreto 327/2014): selección del contratista (solicitudes de oferta, aceptaciones/negaciones), contratación, designación e inicio (representantes, acta de inicio, Libro de Obra según Res. 742/2000), ejecución y terminación/entrega, con barra de conformación y exportación a PDF con miniaturas de los anexos y previsualización antes de descargar.
- **Comparación de ofertas** lado a lado con exportación a Excel.
- **Sello «Última edición»** en los seis módulos clave: obras/objetos, certificaciones, expedientes, actividades del cronograma, vales de salida y fotos de obra — siempre sabrás quién tocó cada registro y cuándo (con tooltip de fecha y hora exactas).
- **Identidad de marca**: encabezado con el logo de la oficina en todos los informes PDF y en el expediente impreso.

## Notas de instalación

- **Instalador recomendado: NSIS (.exe)** — soporta la auto-actualización interna.
- El instalador MSI se ofrece como alternativa.
- **Si ya tienes la v1.0.2 o v1.0.1 instaladas**: la auto-actualización le ofrecerá instalar esta versión desde el propio diálogo de la app (o descarga el .exe desde esta página y reinstálalo encima; tus datos viven en el servidor, nada se pierde).
