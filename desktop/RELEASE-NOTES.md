# ConstrucHub Desktop v1.0.6

Versión de mantenimiento del cliente de escritorio, sincronizada con la web v1.43.1, centrada en un fix crítico de estabilidad: **abrir una obra recién creada (sin objetos) dejaba la página caída**, además de añadir una **pantalla de error propia en español** para que ningún fallo futuro deje la ventana en blanco o mensajes crípticos en inglés.

## Correcciones

- **Apertura de obras nuevas arreglada («This page couldn't load» / ventana caída)**: al abrir una obra global recién creada — todavía sin objetos de obra — la pantalla del detalle tumbaba toda la aplicación. En la web aparecía el error de Next.js «This page couldn't load. Reload to try again, or go back.»; en el escritorio, la ventana quedaba en blanco. Causa raíz: el «radar del cronograma» del detalle de obra ejecutaba dos hooks (`useMemo`) después de retornos condicionales; al resolverse la consulta con **cero objetos**, el componente se saltaba esos hooks y React lanzaba «Rendered fewer hooks than expected», desmontando el árbol completo. Era invisible en obras que ya tienen objetos (el caso normal) y solo explotaba en obras vacías: exactamente el caso de una obra recién registrada. Los hooks ahora corren siempre en el mismo orden en cada render (verificado reproduciendo el flujo completo lista → apertura antes y después del fix).

## Funcionalidades nuevas

- **Pantalla de error propia (ErrorBoundary)**: el escritorio no tenía ninguna red de seguridad — una excepción de render desmontaba la app y dejaba la ventana congelada en blanco hasta cerrarla. Ahora, si algo falla, aparece una pantalla clara en español: mensaje de que los datos están a salvo (las operaciones no sincronizadas permanecen en la cola local), el **detalle técnico plegado** para reportar el fallo con contexto real y dos botones — **Reintentar** (reinicia la vista sin recargar) y **Recargar la app**. La web gana lo equivalente (`error.tsx`), sustituyendo el críptico mensaje en inglés de Next.js.

## Qué trae desde la v1.0.2 (ya incluido)

- **Subida de adjuntos en escritorio** (v1.0.4): los escáneres PDF/imagen suben por el motor Rust en trozos base64 como `multipart/form-data` real — aplica a certificaciones, presupuestos, vales, ofertas y facturas.
- **Habitaciones fuera de orden** (nivel de obra) con motivo, fecha y responsabilidad (cadena hotelera vs. entidad inversionista), recuperación e historial (v1.0.4).
- **Registro de obras globales en Configuración** y **pase de objetos «de continuidad»** al siguiente ejercicio con estadísticas en cero (v1.0.4).
- **Facturas de servicios organizadas y filtradas por meses** (v1.0.4).
- **Cola de sincronización visible y controlable**: diálogo con todas las operaciones pendientes y fallidas (error exacto del servidor, reintentos) con acciones de Sincronizar / Reintentar / Descartar; descarte automático de operaciones huérfanas (sobre entidades ya eliminadas) (v1.0.5).
- **Alta de obras arreglada**: «Habitaciones totales» 0 válido y toasts de éxito/error en Configuración (v1.0.5).
- **Expediente digital e impreso** en 5 fases del proceso inversionista cubano (Decreto 327/2014) con exportación a PDF y comparación de ofertas exportable a Excel.
- **Sello «Última edición»** en los seis módulos clave: obras/objetos, certificaciones, expedientes, actividades del cronograma, vales de salida y fotos de obra.
- **Icono de la app restaurado** y compilación sin errores de tipos (v1.0.3).

## Notas de instalación

- **Instalador recomendado: NSIS (.exe)** — soporta la auto-actualización interna.
- El instalador MSI se ofrece como alternativa.
- **Si ya tienes la v1.0.5, v1.0.4, v1.0.3, v1.0.2 o v1.0.1 instaladas**: la auto-actualización le ofrecerá instalar esta versión desde el propio diálogo de la app (o descarga el .exe desde esta página y reinstálalo encima; tus datos viven en el servidor, nada se pierde).
