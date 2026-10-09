# ConstrucHub Desktop v1.0.2

Actualización de la app de escritorio con todo lo incorporado a la plataforma desde la v1.0.1: el expediente de obra completo, el sello «Última edición» en todos los módulos clave y el kit de imagen de marca.

## Novedades

- **Expediente digital e impreso del objeto de obra**: la pantalla del expediente se reorganiza según el proceso inversionista cubano (Decreto 327/2014) en 5 fases — selección del contratista (solicitudes de oferta a mínimo 3 constructores, comunicaciones de aceptación/negación), contratación (contrato firmado + dictámenes técnicos), designación e inicio (representantes, acta de inicio, Libro de Obra según Res. 742/2000), ejecución (certificaciones, actas de revisión, trabajos ocultos y paralización) y terminación/entrega. Barra de conformación con checklist de requisitos obligatorios y exportación del expediente impreso en PDF.
- **Expediente impreso con miniaturas**: el PDF exportado embebe las miniaturas de los anexos (imágenes y primera página de los PDF de Cloudinary) junto a cada documento, y el PDF se PREVISUALIZA dentro de la app antes de descargarse.
- **Comparación de ofertas lado a lado**: tabla comparativa de las ofertas presentadas por los constructores (valores, plazos, estado) con exportación a Excel para el análisis de la licitación.
- **Sello «Última edición» en Obras, Certificaciones y Expedientes**: la lista de obras sustituye «Responsable» por «Última edición» (nombre del último usuario que abrió o modificó + tiempo transcurrido, tooltip con fecha y hora exactas). El mismo sello llega a las tarjetas de certificación (abrir/editar/marcar pagada/adjuntar escáner) y a los expedientes (abrir la pantalla detallada o modificar cualquier sección: contrato, actas, ofertas, representantes, Libro de Obra).
- **Identidad de marca**: encabezado con el logo de la oficina en todos los informes PDF y del expediente impreso.
- **Contrato vinculado al objeto de obra**: constructor, número de contrato, valor (inicial + suplementos) y plazo del expediente son los mismos registrados en el objeto de obra — única fuente de verdad.
- Corregido: componente de casilla faltante que rompía la compilación del cliente de escritorio desde la sincronización v1.38.0.

## Notas de instalación

- **Instalador recomendado: NSIS (.exe)** — soporta la auto-actualización interna.
- El instalador MSI se ofrece como alternativa.
- **Si ya tienes la v1.0.1 instalada**: la auto-actualización le ofrecerá instalar esta versión desde el propio diálogo de la app (o descarga el .exe desde esta página y reinstálalo encima; tus datos viven en el servidor, nada se pierde).
