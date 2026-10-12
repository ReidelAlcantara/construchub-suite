# ConstrucHub Desktop v1.0.4

Versión de funcionalidades del cliente de escritorio, sincronizada con la web v1.42.0: registro de habitaciones fuera de orden a nivel de obra, obras globales registrables desde Configuración, pase de objetos «de continuidad» al siguiente ejercicio con estadísticas en cero, facturas de servicios organizadas por meses y — la corrección más importante de esta versión — **la subida de adjuntos (escáneres PDF/imagen) funciona en la app de escritorio**, incluidas las certificaciones de obra.

## Correcciones

- **Subida de adjuntos funcional en escritorio (todas las entidades)**: los escáneres PDF/imagen NO podían subirse desde la app de escritorio — el formulario de adjuntos usa XMLHTTPRequest con FormData (para mostrar el progreso de subida) y el puente de la app solo interceptaba `fetch`, de modo que los multipart caían contra el servidor local y fallaban en silencio. Ahora el puente intercepta también esos XHR: el archivo se envía al motor Rust **por trozos base64** (sin chocar con el límite del IPC), el motor lo recompone y lo envía al servidor como `multipart/form-data` real con la cookie de sesión, con **progreso de subida real por trozo**. Aplica a todos los módulos con adjuntos — certificaciones de obra, presupuestos, vales de salida, ofertas y facturas (comerciales y de servicios) — tanto en la subida directa a un documento existente como en la subida «pendiente» de los formularios de creación (que se commitea al guardar). Se verificó el flujo completo de la web, que no necesitaba cambios: subida, lista, previsualización in-app del PDF (visor con blob local), miniaturas de la primera página y descarga.

## Funcionalidades nuevas

- **Habitaciones fuera de orden (nivel de obra)**: nueva sección en el detalle de cada obra para registrar las habitaciones (o grupos/bloques, con cantidad) que están fuera de servicio, con el **motivo** (nota breve de por qué), la **fecha desde la que están fuera de orden** y la **responsabilidad** de la reparación: la **cadena hotelera** (opera el inmueble) o la **entidad inversionista** (dueña del inmueble). La cabecera resume «X de N habitaciones fuera de orden · N disponibles · % de disponibilidad» con barra de progreso y desglose por responsabilidad. Edición fácil: el mismo diálogo registra y edita; acciones rápidas para marcar **Recuperada** (queda como historial plegable) y reabrir.
- **Registro de obras en Configuración (obras globales)**: nueva pestaña «Obras» en Configuración para registrar, editar y eliminar obras — **las mismas del módulo Obras** (mismos endpoints y formularios, sin incompatibilidad). Las obras ahora son **globales de verdad**: se registran una vez y son visibles en todos los ejercicios; los **objetos de obra** siguen siendo específicos de cada año. Las obras existentes conservan su año de origen como referencia (badge «De 2026»). Esto corrige la inconsistencia por la que una obra creada en un año desaparecía al cambiar de ejercicio.
- **Objetos de continuidad (pase al siguiente ejercicio)**: al cierre de año, un objeto que no terminó se marca **de continuidad** (icono de repetición en su tarjeta) y se pasa al ejercicio siguiente. El pase transaccional crea la copia «**tal como está creado**» — constructor, contrato, NIT, entidad inversionista, valores financieros y cronograma planificado (actividades y red de dependencias CPM) — y su expediente. Las **estadísticas nacen en cero** en el nuevo periodo: certificaciones, vales, movimientos y avance de actividades no se copian; **quedan en el periodo que termina**, en el objeto original, que se marca «De continuidad → {año}». La copia muestra «Continuidad de {año}». Si el ejercicio siguiente no existe, el diálogo permite crearlo al momento (Dueño/Administrador).
- **Facturas de servicios por meses**: el módulo agrupa las facturas por mes (cabecera con cantidad y subtotal del mes, más recientes primero) y permite filtrar por un mes concreto con chips de los meses con datos. Búsqueda y total general se mantienen.

## Qué trae desde la v1.0.2 (ya incluido)

- **Expediente digital e impreso del objeto de obra** en 5 fases del proceso inversionista cubano (Decreto 327/2014): selección del contratista, contratación, designación e inicio (Libro de Obra según Res. 742/2000), ejecución y terminación/entrega, con exportación a PDF con miniaturas de los anexos y previsualización antes de descargar.
- **Comparación de ofertas** lado a lado con exportación a Excel.
- **Sello «Última edición»** en los seis módulos clave: obras/objetos, certificaciones, expedientes, actividades del cronograma, vales de salida y fotos de obra.
- **Icono de la app restaurado** y compilación sin errores de tipos (v1.0.3).

## Notas de instalación

- **Instalador recomendado: NSIS (.exe)** — soporta la auto-actualización interna.
- El instalador MSI se ofrece como alternativa.
- **Si ya tienes la v1.0.3, v1.0.2 o v1.0.1 instaladas**: la auto-actualización le ofrecerá instalar esta versión desde el propio diálogo de la app (o descarga el .exe desde esta página y reinstálalo encima; tus datos viven en el servidor, nada se pierde).
