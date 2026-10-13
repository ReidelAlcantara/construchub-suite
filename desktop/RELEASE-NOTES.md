# ConstrucHub Desktop v1.0.7

Versión centrada en el fix de los **anexos del módulo Expedientes de obra**: hasta ahora, insertar el PDF escaneado del **acta de inicio** (o cualquier anexo del expediente: actas, dictámenes, comunicaciones, contrato de ejecución, ofertas, representantes, libro de obra) fallaba con un error críptico. Sincronizada con la web v1.43.2.

## Correcciones

- **Anexos del expediente que sí suben (acta de inicio incluida)**: dos causas se combinaban. (1) El archivo viajaba como `multipart` al servidor y Vercel limita el cuerpo de las funciones a ~4.5 MB — los escaneos típicos de un acta de inicio (5-15 MB) morían con `FUNCTION_PAYLOAD_TOO_LARGE` ANTES de que la lógica de la app corriera, aunque el formulario declarara 10 MB de máximo. (2) En el escritorio, además, el interceptor de `fetch` destruía los cuerpos FormData (`"[object FormData]"` → 400 del servidor). SOLUCIÓN: **subida directa a Cloudinary firmada por el servidor** — el navegador pide una firma a la nueva ruta `/api/uploads/sign` (solo usuarios con sesión) y sube el archivo por XHR con progreso real DIRECTO al almacenamiento (sin pasar por Vercel); el documento se registra luego por JSON con la URL pública resultante. La CSP del escritorio se amplía para permitir el XHR a `api.cloudinary.com`. Aplica a los 6 formularios de anexos del expediente, hasta 10 MB reales, con mensajes claros de tipo/tamaño ANTES de intentar subir.

- **fetch + FormData ya no se destruye en el escritorio**: el puente detecta cuerpos FormData, los serializa a bytes multipart REALES (boundary y content-type intactos, validado con 17/17 pruebas) y los envía por el motor Rust en trozos base64 con el comando nuevo `upload_api_request`. Esto arregla también las **importaciones de inventario de almacén y de Precons3** en el escritorio, que usan el mismo patrón.

## Qué trae desde la v1.0.4 (ya incluido)

- **Subida de adjuntos en escritorio** (v1.0.4): los escáneres PDF/imagen suben por el motor Rust en trozos base64 como `multipart/form-data` real — aplica a certificaciones, presupuestos, vales, ofertas y facturas.
- **Habitaciones fuera de orden** (nivel de obra) con motivo, fecha y responsabilidad (cadena hotelera vs. entidad inversionista), recuperación e historial.
- **Registro de obras globales en Configuración** y **pase de objetos «de continuidad»** al siguiente ejercicio con estadísticas en cero.
- **Facturas de servicios organizadas y filtradas por meses**.
- **Cola de sincronización visible y controlable**: diálogo con todas las operaciones pendientes y fallidas (error exacto del servidor, reintentos) con acciones de Sincronizar / Reintentar / Descartar; descarte automático de operaciones huérfanas (v1.0.5).
- **Alta de obras arreglada**: «Habitaciones totales» 0 válido y toasts de éxito/error en Configuración (v1.0.5).
- **Apertura de obras nuevas arreglada** y pantalla de error propia en español (v1.0.6).
- **Expediente digital e impreso** en 5 fases del proceso inversionista cubano (Decreto 327/2014) con exportación a PDF y comparación de ofertas exportable a Excel.
- **Sello «Última edición»** en los seis módulos clave: obras/objetos, certificaciones, expedientes, actividades del cronograma, vales de salida y fotos de obra.

## Notas de instalación

- **Instalador recomendado: NSIS (.exe)** — soporta la auto-actualización interna.
- El instalador MSI se ofrece como alternativa.
- **Si ya tienes la v1.0.6, v1.0.5, v1.0.4, v1.0.3, v1.0.2 o v1.0.1 instaladas**: la auto-actualización le ofrecerá instalar esta versión desde el propio diálogo de la app (o descarga el .exe desde esta página y reinstálalo encima; tus datos viven en el servidor, nada se pierde).
