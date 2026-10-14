# ConstrucHub Desktop v1.0.8

Versión centrada en el módulo de **Expedientes de obra**: la causa raíz que bloqueaba TODAS las mutaciones del expediente queda eliminada, y la selección de archivos se moderniza con progreso visible.

## Correcciones

- **«Error al agregar documento» eliminado de raíz**: desde hacía varias versiones, cualquier mutación del expediente (acta de inicio y demás documentos, contrato, ofertas, representantes, Libro de Obra) fallaba con el error genérico aunque el archivo fuera válido e incluso pequeño (un acta de inicio de 660 KB). La validación de ejercicio consultaba una columna que no existe en el modelo del expediente, y Prisma rechazaba la consulta antes de tocar la base de datos. El ejercicio ahora se resuelve a través del objeto de obra asociado (relación 1:1). Complementa la subida directa de la v1.0.7: entre ambas, los anexos quedan garantizados, pequeños o grandes (hasta 10 MB).

## Mejoras

- **Selector de archivos moderno**: zona de arrastrar-y-soltar (o clic para elegir) con vista previa del archivo — icono por tipo, nombre y tamaño —, botones de cambiar/quitar y validación inmediata de formato (PDF, JPG, PNG, WebP, GIF) y tamaño (máx 10 MB) con mensajes claros, antes de subir nada al servidor.
- **Progreso porcentual real y visible**: la subida directa a Cloudinary ya medía el avance, pero nadie lo mostraba. Ahora hay barra animada con el porcentaje exacto y el botón lo refleja («Subiendo… 47%») en las seis pantallas del expediente: documentos/actas, contrato, ofertas, representantes y Libro de Obra.

## Notas de instalación

- **Instalador recomendado: NSIS (.exe)** — soporta la auto-actualización interna.
- Las versiones 1.0.1 a 1.0.7 se auto-actualizan solas al abrir la app.
- Requiere Windows 10/11 (64 bits).
