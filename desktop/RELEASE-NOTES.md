# ConstrucHub Desktop v1.0.5

Versión de mantenimiento del cliente de escritorio, sincronizada con la web v1.43.0, centrada en **desatascar la sincronización** y en **arreglar el alta de obras** desde la pestaña «Obras» de Configuración: cola de sincronización por fin visible y controlable, descarte automático de operaciones huérfanas (p. ej. sobre una obra ya eliminada) y corrección de la validación que rechazaba las obras nuevas sin número de habitaciones.

## Correcciones

- **Alta de obras arreglada (validación de «Habitaciones totales»)**: el servidor rechazaba con un error 400 la creación de obras cuando «Habitaciones totales» se dejaba vacío — el formulario envía `0` (el campo es opcional) pero la validación del servidor exigía un número positivo (>0). Además el fallo era **invisible** desde la pestaña «Obras» de Configuración: ese formulario no mostraba el error del servidor y el diálogo se quedaba abierto sin ningún mensaje («no me deja crear obras»). Ahora `0` es válido en el alta y en la edición, y Configuración muestra toasts de éxito y de error con el motivo exacto, igual que el módulo Obras. **Las creaciones de obra que hubieran quedado encoladas sin poder sincronizar se completan solas** al reintentarse con el servidor corregido.
- **Descarte automático de operaciones huérfanas**: cuando una operación encolada depende de algo que **ya no existe en el servidor** — p. ej. una edición sobre una obra que fue eliminada — el servidor la rechaza para siempre y la cola quedaba atascada mostrando «sincronización pendiente» con «1 fallida» eterna. Ahora el motor la detecta (404 / «no encontrada»), la **descarta de la cola automáticamente**, lo registra en la auditoría y avisa con un toast informativo. Las que fallan por otros motivos (validación, ejercicio cerrado) no se descartan solas: quedan estacionadas con su error a la espera de tu decisión en el diálogo de la cola.

## Funcionalidades nuevas

- **Cola de sincronización visible y controlable**: el botón «N en cola» del encabezado ya no dispara la sincronización a ciegas — abre un **diálogo con todas las operaciones pendientes y fallidas**: qué son (descripción, módulo, tipo de operación), cuántas veces se han intentado y, en las fallidas, el **error exacto del servidor**. Desde ahí puedes **Sincronizar ahora**, **Reintentar** una operación concreta o **Descartarla** (individualmente o todas las fallidas de golpe). En la web funciona igual (misma interfaz sobre IndexedDB).

## Qué trae desde la v1.0.2 (ya incluido)

- **Subida de adjuntos en escritorio** (v1.0.4): los escáneres PDF/imagen suben por el motor Rust en trozos base64 como `multipart/form-data` real — aplica a certificaciones, presupuestos, vales, ofertas y facturas.
- **Habitaciones fuera de orden** (nivel de obra) con motivo, fecha y responsabilidad (cadena hotelera vs. entidad inversionista), recuperación y rehistorial (v1.0.4).
- **Registro de obras globales en Configuración** y **pase de objetos «de continuidad»** al siguiente ejercicio con estadísticas en cero (v1.0.4).
- **Facturas de servicios organizadas y filtradas por meses** (v1.0.4).
- **Expediente digital e impreso** en 5 fases del proceso inversionista cubano (Decreto 327/2014) con exportación a PDF y comparación de ofertas exportable a Excel.
- **Sello «Última edición»** en los seis módulos clave: obras/objetos, certificaciones, expedientes, actividades del cronograma, vales de salida y fotos de obra.
- **Icono de la app restaurado** y compilación sin errores de tipos (v1.0.3).

## Notas de instalación

- **Instalador recomendado: NSIS (.exe)** — soporta la auto-actualización interna.
- El instalador MSI se ofrece como alternativa.
- **Si ya tienes la v1.0.4, v1.0.3, v1.0.2 o v1.0.1 instaladas**: la auto-actualización le ofrecerá instalar esta versión desde el propio diálogo de la app (o descarga el .exe desde esta página y reinstálalo encima; tus datos viven en el servidor, nada se pierde).
