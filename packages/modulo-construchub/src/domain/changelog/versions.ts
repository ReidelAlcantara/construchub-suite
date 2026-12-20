// ===================================================================
// DATOS DE VERSIONES — ConstrucHub
// ===================================================================
// Historial completo de versiones con cambios agrupados.
// Se usa en:
//   - ChangelogPanel (módulo Configuración)
//   - UpdateNotifier (diálogo "de versión X a versión Y")
//
// Formato de versión: SemVer (MAJOR.MINOR.PATCH)
//   - MAJOR: cambios breaking
//   - MINOR: nuevas funcionalidades
//   - PATCH: correcciones de bugs
// ===================================================================

export interface CambioVersion {
  tipo: 'feature' | 'fix' | 'refactor' | 'breaking'
  descripcion: string
}

export interface VersionInfo {
  version: string
  fecha: string // ISO date
  titulo: string
  cambios: CambioVersion[]
}

export const VERSION_ACTUAL = '1.44.6'

export const VERSIONES: VersionInfo[] = [
  // === v1.44.6 — Actual ===
  {
    version: '1.44.6',
    fecha: '2026-12-20',
    titulo: 'El wizard de primer uso, dentro de su contenedor',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'EL BOTÓN «SIGUIENTE» DEL WIZARD DE PRIMER USO SE DESBORDABA DEL DIÁLOGO: en el paso final la fila de acciones —puntos de progreso + Atrás + Ver novedades + Explorar la app— no cabía en el ancho del diálogo y el botón de la derecha se salía ~151 px (a 360 px de viewport; también en 375/390/414). La fila no tenía flex-wrap: los tres botones más los puntos competían en una sola línea. Ahora la fila y el grupo de botones envuelven (justify-end): en móvil los botones pasan a líneas adicionales dentro del diálogo y en escritorio se conserva la fila única. Con e2e de regresión que mide los 3 pasos en 6 anchos de viewport.',
      },
    ],
  },

  // === v1.44.5 ===
  {
    version: '1.44.5',
    fecha: '2026-12-18',
    titulo: 'El logo del módulo, reparado dentro de la suite',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'EL ISOTIPO DE CONSTRUCHUB DEJABA DE EXISTIR MONTADO EN LA SUITE: el Logo pedía /icons/icon-192.png — una ruta de host que sirven el despliegue propio y la app de escritorio, pero el shell NO: dentro de /gestion el splash y el header del dashboard quedaban con la imagen rota (404 silencioso en cada visita, incluido el logo del arranque). El isotipo ahora pasa por rutaInterna (el patrón de assets de F-D.3, mismo precedente que los datos de PreconsNav): cada host lo sirve bajo su base — /gestion/icons/icon-192.png en el shell, /icons/* igual que antes en el resto.',
      },
    ],
  },

  // === v1.44.4 ===
  {
    version: '1.44.4',
    fecha: '2026-12-18',
    titulo: 'Botón «Panel»: volver a la suite desde el dashboard',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'EL DASHBOARD GANA UN BOTÓN PARA VOLVER AL PANEL DE LA SUITE: cuando ConstrucHub vive montado en la plataforma (ConstruHub Suite), el header muestra junto a las novedades un botón de panel que regresa al conmutador de módulos en un clic — antes solo podía volverse con el botón del navegador, perdiendo la sesión mental de «estoy en una suite». El botón SOLO existe montado en el shell (la base de montaje no es vacía): el despliegue propio y la app de escritorio no tienen ningún panel al que volver y quedan exactamente igual.',
      },
    ],
  },

  // === v1.44.3 ===
  {
    version: '1.44.3',
    fecha: '2026-12-18',
    titulo: 'Dueño único de migraciones: el esquema viaja con el shell, no con el legacy',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'EL DUEÑO DE LAS MIGRACIONES DEJA DE ESTAR REPARTIDO: las migraciones de la base consolidada viajaban en el build del despliegue legacy (construc-hub) mientras el código que consume el esquema vive en el shell — un cambio podía quedar «verde» en CI y aun así desalinear el otro despliegue. Ahora la carpeta del shell (apps/plataforma/prisma/migrations) es el dueño único con el histórico completo: su build de PRODUCCIÓN corre prisma migrate deploy (guardado por VERCEL_ENV — los previews ya no migran producción, la causa raíz del accidente de fd12), el legacy dejó de migrar, y el replay de bases nuevas reproduce la topología exacta de producción: esquemas físicos más las 13 vistas puente que el cliente lee sin calificar. (Hallazgo n.º 3 del informe de integraciones, sesión 35.)',
      },
    ],
  },

  // === v1.44.2 ===
  {
    version: '1.44.2',
    fecha: '2026-12-18',
    titulo: 'Vistas puente refrescables: el fin del acoplamiento invisible de la base consolidada',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'LAS VISTAS PUENTE DEJAN DE CONGELARSE: la base consolidada consulta varias tablas por vistas «puente» en public que congelan su lista de columnas al crearlas — y una columna nueva en la tabla física sin recrear la vista ya rompió el acceso del dueño (16-12, hotfix 0.29.1). Ahora existe la función refrescar_vistas_puente(): recrea cada vista de paso con TODAS las columnas físicas de hoy, bajo guardas estrictas (solo vistas de paso puras — los joins y las filtradas quedan intactas), y toda migración futura que añada columnas la llama: la recreación pasa de memoria humana a parte del propio flujo. (Hallazgo n.º 2 del informe de integraciones, sesión 34.)',
      },
    ],
  },

  // === v1.44.1 ===
  {
    version: '1.44.1',
    fecha: '2026-12-18',
    titulo: 'Endurecimiento de la integración: el alta estampa el plan de suscripción',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'EL ALTA DE UN USUARIO DE PLATAFORMA ESTAMPA SU PLAN DE PRUEBA CON FECHA EXPLÍCITA: la fila nueva queda con plan «PRUEBA_30» y fecha de inicio de la prueba escritas por el propio alta — antes dependía del valor por defecto de la columna de la base. Para el administrador nada cambia visible: la cuenta atrás de los 30 días sigue corriendo desde el alta, ahora con constancia explícita. (Hallazgo n.º 5 del informe de integraciones, sesión 33.)',
      },
    ],
  },

  // === v1.44.0 ===
  {
    version: '1.44.0',
    fecha: '2026-10-14',
    titulo: 'Expedientes de obra: el «Error al agregar documento» eliminado de raíz y subidas modernas con progreso',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'ARREGLADO «ERROR AL AGREGAR DOCUMENTO» (LA CAUSA QUE BLOQUEABA TODAS LAS MUTACIONES): la validación de ejercicio (SEC-02) consultaba la columna ejercicioId directamente sobre el modelo del expediente — que NO la tiene, pues se vincula 1:1 con el objeto de obra — y el engine de Prisma rechazaba la consulta, de modo que TODAS las mutaciones del módulo (documentos/actas, contrato, ofertas, representantes y Libro de Obra) caían en el error genérico aunque el archivo fuera válido e incluso pequeño (un acta de inicio de 660 KB). El ejercicio ahora se resuelve a través del objeto de obra asociado. Complementa la subida directa de la v1.43.2 (que libraba el límite de 4.5 MB de Vercel): entre ambas, el acta de inicio y cualquier anexo PDF o foto quedan garantizados, pequeños o grandes. Web y escritorio.',
      },
      {
        tipo: 'feature',
        descripcion:
          'SELECTOR DE ARCHIVOS MODERNO EN EXPEDIENTES: el viejo campo «examinar…» se sustituye por una zona de arrastrar-y-soltar (o clic para elegir) con vista previa del archivo — icono por tipo, nombre y tamaño —, botones de cambiar/quitar y validación inmediata de formato (PDF, JPG, PNG, WebP, GIF) y tamaño (máx 10 MB) con mensajes claros, todo ANTES de subir nada.',
      },
      {
        tipo: 'feature',
        descripcion:
          'PROGRESO PORCENTUAL REAL Y VISIBLE: la subida directa a Cloudinary (v1.43.2) ya medía el avance, pero nadie lo mostraba. Ahora cada hook del expediente recibe el progreso y la interfaz lo presenta: barra animada con el porcentaje exacto y el botón reflejándolo («Subiendo… 47%»), en las seis pantallas — actas y documentos, contrato firmado, solicitudes de oferta, designaciones de representantes y Libro de Obra.',
      },
    ],
  },

  // === v1.43.2 ===
  {
    version: '1.43.2',
    fecha: '2026-10-14',
    titulo: 'Anexos del expediente que sí suben: acta de inicio y PDF grandes por subida directa',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'ANEXOS DEL EXPEDIENTE ARREGLADOS (ACTA DE INICIO Y DEMÁS PDF): al insertar el PDF escaneado del acta de inicio — o cualquier anexo del expediente: actas, dictámenes, comunicaciones, contrato de ejecución, ofertas, representantes y libro de obra — la subida fallaba con un error críptico. Causa raíz: el archivo viajaba como multipart AL SERVIDOR, y Vercel limita el cuerpo de las funciones a ~4.5 MB (FUNCTION_PAYLOAD_TOO_LARGE), aunque la app declarara 10 MB de máximo. Los escaneos típicos de un acta de inicio (5-15 MB) morían en la plataforma ANTES de que la lógica de la app corriera: por eso el tipo de anexo «no dejaba subir el archivo». SOLUCIÓN: subida DIRECTA a Cloudinary firmada por el servidor — el navegador pide una firma (nueva ruta /api/uploads/sign, solo sesión + carpeta del proyecto) y sube el archivo por XHR con progreso real DIRECTO al almacenamiento, sin pasar por Vercel; luego el documento se registra por JSON con la URL pública resultante. Aplica por igual en web y escritorio, para los 6 formularios de anexos del expediente (hasta 10 MB reales), con mensajes claros de tipo/tamaño ANTES de intentar subir.',
      },
      {
        tipo: 'fix',
        descripcion:
          'ESCRITORIO: FETCH CON FORMDATA DESTRUIDO («[object FormData]»): en la app de escritorio, el interceptor de fetch convertía cualquier cuerpo no-texto con String() — un FormData se volvía literalmente «[object FormData]» y el servidor respondía 400. Por eso NINGÚN fetch+FormData funcionaba en el escritorio (los anexos del expediente en versiones previas y, todavía hoy, las importaciones de inventario de almacén y de Precons3). Ahora el puente detecta los cuerpos FormData, los serializa a bytes multipart REALES (boundary y content-type intactos) y los envía por el motor Rust por trozos con el comando nuevo upload_api_request. Las importaciones de Excel vuelven a funcionar offline-bridge incluido.',
      },
      {
        tipo: 'refactor',
        descripcion:
          'POLÍTICA DE SEGURIDAD AMPLIADA (CSP): connect-src ahora permite api.cloudinary.com tanto en la web como en el escritorio — necesario para que el XHR de subida directa (firmado, sin secretos en el cliente) llegue al almacenamiento desde el navegador. La firma solo cubre (timestamp, carpeta): nunca expone el API secret y caduca en segundos.',
      },
    ],
  },

  // === v1.43.1 ===
  {
    version: '1.43.1',
    fecha: '2026-10-13',
    titulo: 'Apertura de obras nuevas arreglada y pantalla de error propia',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'APERTURA DE OBRAS NUEVAS ARREGLADA («THIS PAGE COULDN’T LOAD»): abrir una obra recién creada (sin objetos de obra todavía) tumbaba la página entera con la pantalla de error de Next.js en inglés. Causa raíz: el «radar del cronograma» del detalle de obra tenía dos useMemo DESPUÉS de retornos condicionales — al resolver la consulta con cero objetos, el componente saltaba esos hooks y React lanzaba «Rendered fewer hooks than expected», desmontando toda la app. Era invisible en obras con objetos (el camino normal) y solo explotaba en obras vacías: justo el caso de una obra global recién registrada. Los hooks ahora corren siempre en el mismo orden; se verificó reproduciendo el flujo completo (lista → apertura) antes y después del fix.',
      },
      {
        tipo: 'feature',
        descripcion:
          'PANTALLA DE ERROR PROPIA EN ESPAÑOL: la web no tenía error.tsx, así que cualquier excepción de render mostraba el críptico «This page couldn’t load. Reload to try again, or go back.» de Next.js. Ahora existe una pantalla propia: mensaje claro (los datos y la cola de sincronización están a salvo), detalle técnico plegado para reportar el fallo con contexto y botones «Reintentar» (reinicia la vista sin recargar) y «Recargar la app». El escritorio gana lo equivalente (ErrorBoundary): antes dejaba la ventana en blanco para siempre; ahora ofrece reintentar o recargar sin perder la cola local.',
      },
    ],
  },

  // === v1.43.0 ===
  {
    version: '1.43.0',
    fecha: '2026-10-13',
    titulo: 'Sincronización desatascada: cola visible, descarte de huérfanas y alta de obras arreglada',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'ALTA DE OBRAS ARREGLADA (VALIDACIÓN DE HABITACIONES): el servidor rechazaba con un error 400 la creación de obras cuando «Habitaciones totales» se dejaba vacío — el formulario envía 0 (el campo es opcional) pero la validación del servidor exigía un número POSITIVO (>0). El fallo además era INVISIBLE desde la nueva pestaña «Obras» de Configuración porque ese formulario no mostraba el error del servidor (el diálogo se quedaba abierto sin mensaje). Ahora 0 es válido en el alta y la edición, y la pestaña de Configuración muestra toasts de éxito y de error con el motivo exacto, igual que el módulo Obras. Esto también desatasca las creaciones de obra que hubieran quedado encoladas sin poder sincronizar: al reintentarse con el servidor corregido, se completan solas.',
      },
      {
        tipo: 'feature',
        descripcion:
          'COLA DE SINCRONIZACIÓN VISIBLE: el botón «N en cola» del encabezado ya no dispara la sincronización a ciegas — abre un diálogo con TODAS las operaciones pendientes y fallidas: qué son (descripción, módulo, tipo de operación), cuántas veces se han intentado y, en las fallidas, el ERROR EXACTO del servidor. Desde ahí se puede Sincronizar ahora, REINTENTAR una operación concreta o DESCARTARLA (individualmente o todas las fallidas de golpe). Antes, una operación rechazada quedaba atrapada para siempre en la cola («sincronización pendiente», «no se pudo sincronizar ninguna operación (1 fallida)») sin ninguna forma de verla ni de quitarla.',
      },
      {
        tipo: 'feature',
        descripcion:
          'DESCARTE AUTOMÁTICO DE HUÉRFANAS (ESCRITORIO): cuando una operación encolada depende de algo que YA NO EXISTE en el servidor — p. ej. una edición sobre una obra que fue eliminada — el servidor la rechaza para siempre. Ahora el motor de sincronización la detecta (404 / «no encontrada»), la descarta de la cola AUTOMÁTICAMENTE y lo registra en la auditoría, avisando al usuario con un toast informativo. Las que fallan por otros motivos (validación, ejercicio cerrado) no se descartan solas: quedan estacionadas con su error a la espera de decisión en el diálogo de la cola, y en la web tampoco se reintentan en bucle. En el escritorio, v1.0.5.',
      },
    ],
  },

  // === v1.42.0 ===
  {
    version: '1.42.0',
    fecha: '2026-10-12',
    titulo: 'Habitaciones fuera de orden, obras globales, continuidad de objetos y subida de adjuntos en escritorio',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'HABITACIONES FUERA DE ORDEN (NIVEL DE OBRA): el detalle de cada obra gana una sección para registrar las habitaciones (o grupos/bloques) fuera de orden, con la cantidad que representan, el MOTIVO (nota breve de por qué están fuera de servicio), la FECHA desde la que están fuera de orden y la RESPONSABILIDAD de la reparación: la CADENA HOTELERA (opera el inmueble) o la ENTIDAD INVERSIONISTA (dueña del inmueble). La cabecera resume «X de N habitaciones fuera de orden · N disponibles · % de disponibilidad» con barra de progreso y desglose por responsabilidad. Función fácil de editar y actualizar: el mismo diálogo sirve para registrar y editar, y hay acciones rápidas para marcar RECUPERADA (volvió a servicio, queda como historial plegable) y REABRIR. En la web y en la app de escritorio.',
      },
      {
        tipo: 'feature',
        descripcion:
          'REGISTRO DE OBRAS EN CONFIGURACIÓN (OBRAS GLOBALES): nueva pestaña «Obras» en el panel de Configuración desde la que se registran, editan y eliminan las obras — las mismas del módulo Obras, con los mismos formularios y endpoints, sin incompatibilidad. Las obras pasan a ser GLOBALES de verdad: se registran una vez y son visibles en TODOS los ejercicios contables (cada una muestra los objetos del ejercicio activo); los OBJETOS de obra siguen aislados por año. Las obras legadas conservan el año de origen como referencia (badge «De 2026»); las nuevas nacen globales. Esto corrige la inconsistencia por la que una obra creada en un año «desaparecía» al cambiar de ejercicio.',
      },
      {
        tipo: 'feature',
        descripcion:
          'OBJETOS DE CONTINUIDAD (PASE AL SIGUIENTE EJERCICIO): al cierre de año, un objeto que no terminó se puede marcar DE CONTINUIDAD y pasar al ejercicio siguiente desde su tarjeta (icono de repetición). El pase —transaccional— crea la copia «tal como está creado»: constructor, contrato, NIT, entidad inversionista, valores financieros y cronograma planificado (actividades y red CPM), y crea su expediente. Las ESTADÍSTICAS NACEN EN CERO en el nuevo periodo: certificaciones, vales, movimientos, avance de actividades y paros técnicos NO se copian — quedan en el periodo que termina, en el objeto original, que queda marcado «De continuidad → {año}». La copia muestra «Continuidad de {año}». Si el ejercicio del año siguiente no existe, el propio diálogo permite crearlo (Dueño/Administrador). Mejora sobre lo propuesto: la red de dependencias CPM también se copia con el plan, para no rehacer la red a mano.',
      },
      {
        tipo: 'fix',
        descripcion:
          'SUBIDA DE ADJUNTOS EN LA APP DE ESCRITORIO (VERIFICACIÓN DE ADJUNTOS): los escáneres PDF/imagen NO podían subirse desde la app de escritorio — el upload viaja por XMLHTTPRequest con FormData y el puente de la app solo interceptaba fetch (los multipart caían contra el servidor local y fallaban). Ahora el puente intercepta también esos XHR: el archivo se trocea en base64 hacia el motor Rust, que lo recompone y lo envía como multipart/form-data real con la cookie de sesión y progreso de subida real por trozo. Aplica a TODOS los adjuntos (certificaciones de obra, vales, facturas, ofertas, presupuestos) tanto en subida directa como en la subida «pendiente» de los formularios de creación. La web no necesitaba cambios: se verificó su flujo completo (subida, previsualización in-app, miniaturas de PDF y descarga).',
      },
      {
        tipo: 'feature',
        descripcion:
          'FACTURAS DE SERVICIOS ORGANIZADAS POR MESES: el módulo de facturas de servicios agrupa ahora las facturas por mes (cabecera «Octubre 2026» con cantidad y subtotal del mes, más recientes primero) y permite filtrar por un mes concreto con chips de los meses presentes en los datos. La búsqueda y el total general se mantienen. En la web y en la app de escritorio.',
      },
    ],
  },
  // === v1.41.0 ===
  {
    version: '1.41.0',
    fecha: '2026-10-09',
    titulo: 'El sello «Última edición» se extiende a las Actividades del cronograma, los Vales y las Fotos',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'SELLO «ÚLTIMA EDICIÓN» EN ACTIVIDADES DEL CRONOGRAMA: la tabla de actividades de cada objeto de obra gana la columna «Últ. edición», que muestra el último usuario que tocó cada actividad y cuándo («Nombre · hace 5 min», con tooltip de fecha y hora exactas). Se estampa al crear la actividad (manual o importada desde Excel/imagen), al editar cualquiera de sus datos (plan, avance, pesos, hito), al aplicar el PARTE DE AVANCE en lote y al crear o cortar dependencias de la red CPM (estampa ambas actividades del vínculo). Actividades legadas sin sello muestran el fallback (quien la registró + su última actualización) hasta que alguien las toque. Web y escritorio.',
      },
      {
        tipo: 'feature',
        descripcion:
          'SELLO «ÚLTIMA EDICIÓN» EN VALES DE SALIDA: la lista de vales del módulo Almacén gana la columna «Últ. edición» con el último usuario que abrió o modificó cada vale y el tiempo transcurrido (tooltip exacto). Se estampa al ABRIR (diálogo de edición o visor del escáner) y al MODIFICAR: crear el vale con sus materiales, editar datos, cambiar de estado, agregar/editar/eliminar materiales y adjuntar o eliminar el escáner. Vales legados sin sello muestran el fallback (quien lo registró + su última actualización).',
      },
      {
        tipo: 'feature',
        descripcion:
          'SELLO «ÚLTIMA EDICIÓN» EN FOTOS DE OBRA: la galería fotográfica estampa quién fue el último usuario en abrir cada foto (lightbox) o modificarla (subirla, editar su descripción o periodo). La tarjeta de cada foto muestra el sello compacto al posar el puntero y el lightbox muestra la línea completa «Última edición: {usuario} · {tiempo}» junto a «Subida por». Fotos legadas sin sello caen al fallback (quien la subió + momento de la subida).',
      },
    ],
  },
  // === v1.40.0 ===
  {
    version: '1.40.0',
    fecha: '2026-10-09',
    titulo: 'El sello «Última edición» se extiende a Certificaciones y Expedientes + liberación de la app de escritorio',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'SELLO «ÚLTIMA EDICIÓN» EN CERTIFICACIONES: cada tarjeta de certificación del módulo Presupuestos y Certificaciones muestra ahora, junto al constructor y el contrato, quién fue el último usuario en abrir o modificar la certificación y cuándo («Nombre · hace 5 min», con tooltip de fecha y hora exactas). Se estampa al ABRIR (diálogo de edición o visor del escáner) y al MODIFICAR: crear, editar datos, cambiar de estado, marcar o desmarcar como pagada, y adjuntar o eliminar el escáner de la factura. Certificaciones legadas sin sello muestran el fallback (quien la registró + su última actualización) hasta que alguien las toque.',
      },
      {
        tipo: 'feature',
        descripcion:
          'SELLO «ÚLTIMA EDICIÓN» EN EXPEDIENTES: la tarjeta de cada objeto de obra del módulo Expedientes y el encabezado de su pantalla detallada muestran el último usuario que abrió el expediente o modificó cualquiera de sus secciones (estado y observaciones, contrato firmado, documentos y actas, solicitudes de oferta, representantes designados y Libro de Obra), con tiempo relativo y tooltip exacto. Al aceptar una oferta que propaga el constructor al objeto de obra, también se refresca el sello del objeto. Expedientes sin actividad propia heredan el sello de su objeto de obra.',
      },
      {
        tipo: 'feature',
        descripcion:
          'APP DE ESCRITORIO v1.0.2 LIBERADA: la versión de escritorio (Windows, instaladores NSIS .exe y MSI con auto-actualización firmada) se libera con todo lo incorporado a la plataforma desde la v1.0.1: expediente digital e impreso del objeto de obra con sus cinco fases del proceso inversionista, miniaturas de anexos en el PDF, previsualización del expediente antes de descargarlo, comparación de ofertas lado a lado exportable a Excel, identidad de marca en los informes y el sello «Última edición» en obras, objetos, certificaciones y expedientes. La auto-actualización llega sola a quienes ya tienen instalada la v1.0.1.',
      },
    ],
  },
  // === v1.39.0 ===
  {
    version: '1.39.0',
    fecha: '2026-10-09',
    titulo: '«Última edición» en la pantalla de Obras: quién y cuándo se tocó cada obra y objeto',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'COLUMNA «ÚLTIMA EDICIÓN» EN OBRAS: la columna «Responsable» de la lista de obras se transforma en «Última edición» y muestra dos líneas: el NOMBRE del último usuario que abrió o modificó la obra y el tiempo transcurrido («ahora», «hace 5 min», «hace 2 h», «ayer», «hace 3 días» o la fecha corta). Al posar el puntero sobre la celda, un tooltip muestra la fecha y hora exactas de esa edición. El orden de la columna también funciona: la obra más recientemente tocada queda primero. La exportación a Excel de la lista incorpora la misma información en una sola celda.',
      },
      {
        tipo: 'feature',
        descripcion:
          'SELLO DE ÚLTIMA EDICIÓN EN OBRA Y OBJETO: cada obra y objeto de obra guarda ahora quién lo abrió o modificó por última vez y cuándo. Se estampa al ABRIR el detalle de la obra o del objeto, y al MODIFICAR: crear obra, crear objeto, editar datos, valores financieros y cronograma de ejecución, eliminar objeto y restaurar. El sello del objeto alcanza también a su obra madre, así la lista de obras siempre refleja la actividad real del equipo. La tarjeta de cada objeto en el detalle de la obra sustituye el antiguo «Por {responsable}» por «{usuario} · hace {tiempo}» con icono de historial y tooltip con la fecha y hora exactas.',
      },
      {
        tipo: 'fix',
        descripcion:
          'DATOS LEGADOS SIN SELLO: las obras y objetos creados antes de esta versión no tienen sello todavía; en esos casos la columna y las tarjetas muestran el fallback (quien registró el registro + su última actualización de datos), de modo que la pantalla nunca queda vacía. En cuanto cualquier usuario abra o edite el registro, el sello real toma su lugar. Web y escritorio incluidos.',
      },
    ],
  },
  // === v1.38.0 ===
  {
    version: '1.38.0',
    fecha: '2026-10-09',
    titulo: 'Previsualización del expediente impreso, miniaturas de la primera página de los PDF y comparación de ofertas exportable a Excel',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'PREVISUALIZACIÓN DEL PDF ANTES DE DESCARGARLO: el botón «Expediente impreso» ya no descarga directamente: genera el PDF y lo abre en un diálogo de previsualización con el documento embebido (visor nativo del navegador), su nombre y peso en MB. Desde el propio diálogo se puede DESCARGAR (reutiliza el PDF ya generado, sin recomponerlo), ABRIRLO en una pestaña nueva o cerrarlo sin guardar. Al cerrar se libera la memoria del archivo (blob URL), y si se regenera siendo uno abierto, el anterior se libera también. Incluye una ayuda para webviews que no renderizan PDF embebido (escritorio): «Descargar» o «Abrir» funcionan siempre.',
      },
      {
        tipo: 'feature',
        descripcion:
          'MINIATURAS DE LA PRIMERA PÁGINA DE LOS PDF: los PDF anexados desde esta versión se suben a Cloudinary como recurso de imagen, lo que permite transformarlos — la galería del expediente impreso pide la PRIMERA PÁGINA como JPEG reducido (pg_1, w_480) y la muestra junto a las miniaturas fotográficas, y la vista de comparación de ofertas muestra la miniatura del documento (imagen o primera página del PDF) en cada columna, pulsable para abrir el visor. La detección es automática por URL; los PDF subidos antes de v1.38.0 (recurso «raw», no transformable) mantienen el icono de documento como antes. La URL original sigue sirviendo el PDF completo para descarga y visionado.',
      },
      {
        tipo: 'feature',
        descripcion:
          'EXPORTAR LA COMPARACIÓN DE OFERTAS A EXCEL: nuevo botón «Excel» en la Fase 1 — Selección del Contratista que descarga la comparación de la licitación como .xlsx con DOS hojas: «Comparación», con una fila por constructor (NIT, estado, valor ofertado, delta absoluto y % frente al mejor precio, insignia de mejor precio, plazo y delta de días frente al menor, insignia de menor plazo, fechas y observaciones) y «Resumen», con 10 indicadores de la licitación (constructores invitados, aceptadas, menor/mayor valor, ahorro potencial en CUP y %, menor/mayor plazo, ofertas que comparan). El archivo se nombra con el objeto de obra y la fecha. Motor puro tabularComparacionOfertas() en el dominio compartido web + escritorio, con 35 pruebas nuevas de dominio.',
      },
    ],
  },
  // === v1.37.0 ===
  {
    version: '1.37.0',
    fecha: '2026-10-09',
    titulo: 'Expediente con visión: miniaturas de anexos en el PDF impreso y comparación de ofertas lado a lado',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'MINIATURAS DE ANEXOS EN EL EXPEDIENTE IMPRESO: el PDF del expediente incluye ahora la nueva sección «Galería de Anexos (Miniaturas)» con todos los anexos del expediente embebidos como miniaturas — ofertas de la licitación, contrato, dictámenes, comunicaciones, actas, representantes y anotaciones del libro de obra — en una rejilla de 4 por fila con su nombre y tipo. Las imágenes se cargan de Cloudinary en versión reducida (480 px, JPEG automático) para mantener el PDF ligero, manteniendo su proporción natural; los anexos en PDF (y cualquier imagen que no pueda cargarse) muestran un icono vectorial de documento. La exportación es ahora asíncrona con indicador de carga en el botón («Generando…»), tolerante a fallos y con tope de 48 miniaturas para documentos muy voluminosos.',
      },
      {
        tipo: 'feature',
        descripcion:
          'COMPARACIÓN DE OFERTAS LADO A LADO EN PANTALLA: la Fase 1 — Selección del Contratista incorpora la vista «Comparación» (conmutador Lista/Comparación): las ofertas se enfrentan constructor contra constructor en columnas — valor ofertado con la insignia «Mejor precio» y su desviación frente a la mejor (+CUP y +%), plazo ofertado con «Menor plazo» y sus días de más, fechas, observaciones y documento anexo — con acciones rápidas de Aceptar/Negativa/Reevaluar sin salir de la comparación. Una franja resume el AHORRO POTENCIAL de la licitación (diferencia y % entre la más cara y la más económica) para apoyar la decisión del inversionista.',
      },
      {
        tipo: 'feature',
        descripcion:
          'COMPARACIÓN LADO A LADO EN EL EXPEDIENTE IMPRESO: el PDF añade, tras la tabla de ofertas, la matriz «Comparación de ofertas (lado a lado)» — criterios en filas (estado, valor, delta frente al mejor precio, plazo, delta frente al menor plazo, fechas y documento) y constructores en columnas, con asteriscos marcando el mejor precio y el menor plazo y la nota del ahorro potencial. Motor puro compararOfertas() en el dominio compartido web + escritorio (mejor precio, menor plazo, deltas absolutos y porcentuales, ofertas sin datos excluidas del ranking correspondiente, empates compartidos), con 33 pruebas nuevas de dominio.',
      },
    ],
  },
  {
    version: '1.36.0',
    fecha: '2026-10-07',
    titulo: 'Identidad de marca en todos los informes, expediente simplificado y contrato vinculado al objeto de obra',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'LOGO DE LA OFICINA ISLA EN TODOS LOS INFORMES: el logo oficial aportado por el dueño encabeza ahora la cabecera corporativa de TODAS las exportaciones PDF de la app — informe del objeto, comparativa de objetos, certificaciones, factor calculado, cartas límites, informe del ejercicio, cronograma de actividades, atrasos y expediente impreso — sobre un chip blanco en la banda oscura de cada reporte, en todos los módulos. Los informes en pantalla (Informe de Objeto, Comparativa, Estado de Certificaciones, Factor Calculado y Comparativo de Ejercicios) también muestran el logo en su encabezado. El logo va embebido en la app: funciona sin conexión, igual en web y escritorio.',
      },
      {
        tipo: 'feature',
        descripcion:
          'NUEVO ICONO DE LA APLICACIÓN: el icono oficial sustituye al anterior en el favicon del navegador, en la instalación como PWA (móvil y escritorio), en el icono de la app de escritorio (Windows/macOS/Linux) y en el splash y el logo lateral de la aplicación. En escritorio se regeneró el juego completo de iconos (32 a 1024 px, .ico y .icns).',
      },
      {
        tipo: 'refactor',
        descripcion:
          'LA SOLICITUD DE SERVICIO DESAPARECE DEL EXPEDIENTE: es el MISMO documento que la Solicitud de Oferta al constructor, y queda SOLO esta última (Fase 1 — Selección del Contratista). El checklist de conformación pasa de 11 a 10 requisitos obligatorios y el porcentaje se recalcula en todas las vistas (tarjetas del panel, detalle del objeto y expediente impreso). El tipo de documento «Solicitud de trabajo» deja de ofrecerse al anexar documentos; los históricos registrados siguen mostrándose.',
      },
      {
        tipo: 'feature',
        descripcion:
          'CONTRATACIÓN CON VÍNCULO AL REGISTRO DEL OBJETO DE OBRA: el contrato de ejecución y sus valores ya NO se duplican en el expediente — la Fase 2 muestra el constructor (con NIT), el número de contrato, el VALOR TOTAL CONTRATADO (contrato inicial + suplementos) y el PLAZO (inicio y fin) tal como fueron registrados en el objeto de obra, etiquetados como «Vinculado al registro del objeto de obra — misma información, sin duplicar». En el expediente solo se registran la fecha de firma y el contrato anexo (PDF o foto). El expediente impreso refleja los mismos valores vinculados con su nota explicativa; cualquier cambio de valor o plazo se hace en el módulo Obras y se refleja aquí automáticamente.',
      },
    ],
  },
  // === v1.35.0 ===
  {
    version: '1.35.0',
    fecha: '2026-10-07',
    titulo: 'Expediente digital e impreso del objeto de obra: conformación completa por fases',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'EL EXPEDIENTE SE ORGANIZA POR FASES DEL PROCESO INVERSIONISTA CUBANO (Decreto 327/2014). La pantalla de expediente detallado se reestructura en 5 fases: F1 SELECCIÓN DEL CONTRATISTA (solicitud de servicio, solicitudes de oferta y comunicaciones del inversionista), F2 CONTRATACIÓN (contrato de ejecución y dictámenes técnicos), F3 DESIGNACIÓN E INICIO (representantes designados, acta de inicio, libro de obra, cartas límites y áreas), F4 EJECUCIÓN (certificaciones, actas de revisión, trabajos ocultos, paralización, fotos y almacén) y F5 TERMINACIÓN Y ENTREGA (acta del constructor y acta de entrega al explotador). Cada fase muestra su marco normativo y su estado; la cabecera muestra el PORCENTAJE DE CONFORMACIÓN con barra de progreso sobre los requisitos obligatorios.',
      },
      {
        tipo: 'feature',
        descripcion:
          'SOLICITUDES DE OFERTA (licitación): el inversionista presenta la solicitud a un MÍNIMO DE 3 CONSTRUCTORES; cada oferta se registra con constructor vinculado al módulo Configuración (o manual con NIT), fechas de solicitud y de oferta, valor y plazo ofertados, observaciones y su documento anexo (imagen o PDF). El inversionista ACEPTA una — con la opción de propagar el constructor (y su NIT) al objeto de obra — y marca las demás como NEGATIVAS, bien identificadas con su color y estado. Regla de negocio garantizada en servidor: SOLO UNA OFERTA ACEPTADA por expediente. A partir de la aceptada comienza la conformación del expediente.',
      },
      {
        tipo: 'feature',
        descripcion:
          'NUEVOS DOCUMENTOS DE CONFORMACIÓN: comunicaciones de aceptación y negación de ofertas; DICTAMENES TÉCNICOS de la oferta de contrato con resultado APROBATORIO/NEGATIVO (varios negativos hasta solventar los problemas, el aprobatorio cierra el ciclo); actas de TRABAJOS OCULTOS; actas de PARALIZACIÓN (relacionadas con los paros técnicos del cronograma); actas de REVISIÓN DE CERTIFICACIONES con resultado y VÍNCULO directo a la certificación revisada del módulo Certificaciones; ACTA DE TERMINACIÓN de la obra emitida por el constructor (vinculada al marcador de terminado y fechaFinReal del objeto); y ACTA DE TERMINACIÓN Y ENTREGA del inversionista hacia el explotador (muestra la cadena hotelera de la obra). Todos anexan imagen o PDF con número y fecha.',
      },
      {
        tipo: 'feature',
        descripcion:
          'REPRESENTANTES DESIGNADOS: un documento por el INVERSIONISTA y otro por el CONSTRUCTOR para la atención y control del objeto de obra, cada uno con entidad vinculada a Configuración, representante, cargo, fecha y su documento anexo. LIBRO DE OBRA (Resolución No. 742 de 2000 del MICONS, Reglamento del Libro de Obra, GOC-2000-850-O61): registro de anotaciones con FOLIO consecutivo automático asignado en servidor, fecha, texto y responsable, con foto opcional de la página del libro físico; la sección muestra el marco legal cubano que lo ampara.',
      },
      {
        tipo: 'feature',
        descripcion:
          'EXPEDIENTE IMPRESO: botón «Expediente impreso» que genera el PDF completo del expediente — identificación del objeto, checklist de conformación por fases con marco normativo, ofertas de la licitación con sus estados, contrato y dictámenes, representantes, libro de obra con todas sus anotaciones, certificaciones y actas, actas de terminación/entrega e inventario de documentos anexos. VÍNCULOS CRUZADOS: el detalle del objeto de obra (módulo Obras) ahora muestra la tarjeta «Expediente de Obra» con la conformación por fases; las tarjetas del panel de expedientes muestran el % de conformación y el estado de cada fase; aceptar una oferta actualiza el constructor del objeto; el acta de inicio se vincula a la fecha de inicio del cronograma y la de terminación al estado de terminado.',
      },
      {
        tipo: 'refactor',
        descripcion:
          'DOMINIO PURO expediente-obra.ts compartido web + escritorio: catálogo de documentos con etiquetas/fases/evaluativos, 5 fases con marco normativo cubano, calcularConformacionExpediente() (checklist y % sobre obligatorios), reglas de ofertas (una aceptada, mínimo 3), evaluación de dictámenes (negativos → aprobatorio) y folios consecutivos del libro de obra. Esquema: 3 modelos nuevos (SolicitudOferta, RepresentanteDesignado, AnotacionLibroObra con folio único por expediente), DocumentoExpediente extendido (resultado, número, vínculo a certificación) y 8 tipos de documento nuevos. 6 rutas API nuevas con SEC-02 y subida a Cloudinary; tests de dominio incluidos.',
      },
    ],
  },
  // === v1.34.0 — Actual ===
  {
    version: '1.34.0',
    fecha: '2026-10-04',
    titulo: 'Radar de obra: consolidado multi-objeto y alertas en la campana (paquete P4)',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'RADAR DEL CRONOGRAMA en el detalle de la obra: TODOS los cronogramas de actividades de sus objetos en un solo vistazo — la vista de quien dirige la obra completa, no un objeto suelto. Cada objeto se resume a un semáforo (crítico / atención / en orden / sin cronograma) con su avance físico, sus actividades atrasadas y críticas, su fin pronosticado contra el plazo y una mini línea de tiempo con escala compartida: plan (color del estado), tramo punteado ámbar hasta el fin pronosticado, marca del plazo y línea de hoy. La cabecera resume la obra: fin plan → fin pronosticado con desvío contra el plazo, avance físico global, objetos con alertas y totales de atrasadas. Clic en un objeto abre su cronograma completo.',
      },
      {
        tipo: 'feature',
        descripcion:
          'ALERTAS DEL CRONOGRAMA EN LA CAMPANA: el generador automático de notificaciones (en vivo al abrir la app y en el escaneo diario de Vercel Cron) ahora ejecuta el MISMO motor del cronograma — red CPM, atrasos honestos, pronóstico y alertas — para todos los objetos del ejercicio. Los objetos con alertas que cuentan generan UNA notificación diaria por objeto (nuevo tipo CRONOGRAMA_ATRASO, icono de calendario en cian) que agrega lo principal: «Riesgo en el cronograma: “Objeto X” — 2 alertas: RUTA CRÍTICA atrasada: “Cimentación” · El pronóstico se sale 10 días del plazo. Abra el cronograma del objeto para actuar.» La campana dice DÓNDE mirar; el detalle vive en el cronograma.',
      },
      {
        tipo: 'refactor',
        descripcion:
          'Motor v1.34.0: consolidarCronogramas() en el dominio puro (compartido web + desktop, sin BD) — ejecuta por objeto el mismo pipeline que ve el usuario y lo agrega a la obra. Nueva API GET /api/obras/:id/cronograma-consolidado (SEC-02, ?modalidad= como los informes) sobre un cargador en bloque de 3 consultas; hook useCronogramaConsolidado compartido. 44 pruebas nuevas (todas pasando): semáforo por objeto, agregados de la obra, desvíos contra el plazo, avance global y escenarios sano/vacío. Espejo de escritorio sincronizado (dominio, hook, radar, detalle de obra y campana).',
      },
    ],
  },
  // === v1.33.0 ===
  {
    version: '1.33.0',
    fecha: '2026-10-04',
    titulo: 'Pronóstico de terminación y alertas proactivas (paquete P3)',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'PRONÓSTICO DE TERMINACIÓN (botón «Pronóstico» del cronograma): la respuesta a la pregunta de toda reunión — ¿cuándo terminamos DE VERDAD? Cada actividad viva se proyecta con la evidencia disponible: con avance registrado, su RITMO REAL (avance ÷ días contables ejecutados, sin días de paro) dice lo que falta y cuándo terminaría; sin comenzar y con el inicio vencido, se proyecta desde hoy con su duración de plan (ventana desplazada); las futuras siguen el plan. El strip resume fin del plan → fin pronosticado, desvío contra el PLAZO del objeto (se pasa N días / dentro) y el SPI de contexto, con la tabla de proyecciones por actividad (fin plan vs fin pronóstico, desfase y base del pronóstico).',
      },
      {
        tipo: 'feature',
        descripcion:
          'ALERTAS PROACTIVAS: lo que hay que mirar HOY antes de que sea un problema — ruta crítica atrasada (danger), actividades vencidas, las que debían comenzar y no tienen ejecución registrada, avances ≥ 25 puntos por debajo del esperado, pendientes de cerrar (al 100 % sin marcar terminada), pronóstico fuera del plazo y desfase del fin contra la línea base. Cada alerta trae su acción: abrir el PARTE DE AVANCE o editar la actividad. El botón del toolbar lleva el contador (sin las informativas) y el orden es siempre críticas → atentas → info.',
      },
      {
        tipo: 'feature',
        descripcion:
          'GANTT E INFORMES: las actividades cuya proyección se alarga llevan un SEGMENTO PUNTEADO ÁMBAR del fin del plan al fin pronosticado (el lienzo se extiende para que quepa), con leyenda y tooltip explicativo. El informe PDF gana la sección «Pronóstico de terminación y alertas» (KPIs, alertas coloreadas por severidad y las proyecciones que explican el desvío) y el mini-Gantt trae el tramo punteado. El Excel gana las hojas «Pronóstico» (fin plan vs pronóstico, desfase, base y ritmo %/día) y «Alertas», más las filas del resumen.',
      },
      {
        tipo: 'refactor',
        descripcion:
          'Motor v1.33.0: calcularPronostico() y construirAlertas() en el dominio puro (compartido web + desktop, sin BD — todo se deriva en runtime del plan y el real ya guardados). 35 pruebas nuevas (todas pasando): ritmo real, ventana desplazada, plan futuro, terminadas, desvíos contra el plazo, ritmo con días de paro, las 7 reglas de alertas y el orden por severidad. Espejo de escritorio sincronizado (dominio, panel, tarjeta del pronóstico, Gantt y exportación).',
      },
    ],
  },
  // === v1.32.0 ===
  {
    version: '1.32.0',
    fecha: '2026-10-04',
    titulo: 'Parte de avance: el seguimiento real de la ejecución (paquete P2)',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'PARTE DE AVANCE (botón «Parte de avance» del cronograma): el registro semanal de la ejecución real en UN SOLO diálogo — todas las actividades vivas ordenadas por relevancia (primero las que NECESITAN ATENCIÓN: vencidas o con avance atrasado; luego las en curso; luego las pendientes), cada una con el % ESPERADO a hoy según el plan junto al % real que se edita, de modo que la desviación se ve MIENTRAS se llena. Se marcan terminaciones con su fecha real (hoy por defecto) y, si una actividad tiene avance pero falta la fecha de INICIO real, la fila la pide con un botón «hoy». El parte se aplica de una vez (transaccional) y los atrasos, la ruta crítica, la curva S y el físico-financiero se recalculan al instante. Terminadas, hitos y sin-plan quedan fuera (solo se cuentan).',
      },
      {
        tipo: 'feature',
        descripcion:
          'FECHAS REALES COMPLETAS: la fecha de INICIO real («Comenzó el», con botón «hoy») llega al diálogo de la actividad — antes solo se podía poner el fin real, y el inicio real no tenía forma de registrarse. Con ella, la curva S reparte el valor ganado (EV) en el TIEMPO REAL de ejecución en lugar de estimarlo proporcionalmente. El alta, la edición y el parte validan que el fin real no sea anterior al inicio real.',
      },
      {
        tipo: 'feature',
        descripcion:
          'GANTT PLAN VS REAL (doble barra, estilo MS Project): cuando una actividad tiene fecha de inicio real, la fila se divide — la barra del PLAN (compacta, arriba) y la BARRA REAL (esmeralda, abajo), desde el inicio real hasta el fin real o hasta HOY si sigue corriendo. La línea base punteada baja al borde de la fila, así caben los tres niveles (plan · real · base). La tabla de actividades muestra la mini-línea «real 3/1 → 15/2» bajo la barra de avance, y el informe PDF/Excel trae la columna Real (en el PDF, en esmeralda; el mini-Gantt trae la barra real inferior).',
      },
      {
        tipo: 'refactor',
        descripcion:
          'Motor v1.32.0: nuevo POST /api/objetos/:id/actividades/avance (seguridad estándar SEC-02/03, validación por fila con el nombre de la actividad, vínculo al 100 % con el plazo del objeto y opción «extender el plazo» para cubrir fechas reales, aplicación TRANSACCIONAL). Dominio: construirParteAvance() y validarFilaAvance() compartidos web + desktop; el alta de actividades acepta fechas reales. Espejo de escritorio sincronizado (dominio, hooks, panel, Gantt, tabla, exportación y diálogo del parte).',
      },
    ],
  },
  // === v1.31.0 ===
  {
    version: '1.31.0',
    fecha: '2026-10-03',
    titulo: 'Atraso honesto: paros técnicos, línea base y exportación de informes (paquete P1)',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'PAROS TÉCNICOS DEL OBJETO: registro de los días en que la obra estuvo detenida por causas ajenas al ritmo del ejecutor — ciclones, lluvias intensas, falta de materiales o transporte, apagones prolongados, roturas de equipo — como fecha suelta o rango con su motivo (con chips de motivos habituales del sector). Los días de paro NO CONSUMEN PLAZO en NINGUNA modalidad, incluida la de días calendario: el atraso del objeto y de cada actividad se cuenta SIN ellos. Un mes detenido por falta de cemento deja de contar como atraso del ejecutor. Se gestionan desde el cronograma de actividades (botón «Paros») y desde la propia sección del cronograma de ejecución; la sección muestra el chip «N días de paro técnico dentro del plazo no consumen plazo» y el estado del objeto se recalcula al instante en ambas secciones.',
      },
      {
        tipo: 'feature',
        descripcion:
          'LÍNEA BASE DEL CRONOGRAMA: la fotografía CONGELADA del plan aprobado. Un clic congela las actividades vivas y el plazo vigentes (snapshot del lado del servidor, con comentario opcional de la aprobación); el plan actual se compara contra ella en DIAS CONTABLES — qué actividad se CORRIÓ y cuántos días, cuáles son NUEVAS tras la base, cuáles ELIMINADAS, y cuánto se movió el FIN del plan contra el fin de la base. Distingue «el plan cambió» (replanificación) de «la obra se atrasó» (desempeño): la base de cualquier reclamación contractual. En el Gantt, el plan congelado se dibuja como contorno punteado bajo cada barra; la base se puede reemplazar (queda el historial) o eliminar, siempre con confirmación.',
      },
      {
        tipo: 'feature',
        descripcion:
          'EXPORTACIÓN DEL INFORME DEL CRONOGRAMA (PDF y Excel): el documento de la reunión se genera con un clic, con el membrete del objeto (obra, constructor, contrato, plazo, modalidad). El PDF (identidad corporativa del kit de diseño) trae siete secciones: resumen con KPIs y SPI/CPI, cronograma en mini-Gantt vectorial con línea de hoy, ruta crítica, línea base y franjas de paro técnico, informe de actividades y atrasos en días/semanas/meses, curva S (gráfico + tabla por período), físico-financiero mensual, paros técnicos registrados y desvíos contra la línea base. El Excel trae hojas de Resumen, Actividades (con atrasos y desfases vs base), Curva S, Físico-financiero y Paros. Si hay actividades marcadas, el informe exportado es el de las marcadas; si no, el del total.',
      },
      {
        tipo: 'refactor',
        descripcion:
          'Motor de cálculo v1.31.0: TODAS las funciones que cuentan días del dominio (estado del plazo, red CPM, atrasos, curva S, físico-financiero, duración→fecha) aceptan el calendario de paros técnicos como parámetro opcional — sin paros, el comportamiento es el de siempre (92+24 pruebas pasando). La curva S y el físico-financiero ahora los calcula el PANEL (única fuente de verdad, misma instancia para las vistas y la exportación) y las vistas solo dibujan. Espejo de escritorio sincronizado con las tres funciones nuevas.',
      },
    ],
  },
  // === v1.30.0 ===
  {
    version: '1.30.0',
    fecha: '2026-10-01',
    titulo: 'Importadores de cronogramas mucho más inteligentes (Excel e imagen con OCR)',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'MOTOR DE IMPORTACIÓN INTELIGENTE (dominio nuevo, compartido web/desktop): al subir un Excel se leen TODAS las hojas del libro y se puntúa cuál parece un cronograma (cabeceras reconocidas, cantidad de fechas, filas con datos, nombre de la hoja), eligiéndose la mejor automáticamente — con selector para cambiarla. La fila de cabecera se BUSCA aunque el archivo traiga filas de título encima («CRONOGRAMA DE EJECUCIÓN — OBRA X», que se detecta y muestra como título del documento) e incluso cabeceras partidas en DOS filas («Fecha» arriba / «inicio»-«fin» abajo), que se fusionan.',
      },
      {
        tipo: 'feature',
        descripcion:
          'DETECCIÓN DE COLUMNAS POR TEXTO Y POR CONTENIDO: las columnas se reconocen combinando el encabezado (diccionario ampliado de sinónimos en español e inglés, con tolerancia a errores de tipeo por distancia de Levenshtein) con el CONTENIDO de las celdas (fechas, porcentajes, duraciones, importes, códigos tipo «1.2»/«A-1», nombres largos). Si la cabecera miente o no ayuda, el contenido decide; si ambas señales coinciden la confianza es alta y así se muestra. El usuario sigue pudiendo reasignar cualquier columna a mano y el análisis completo se recalcula al instante.',
      },
      {
        tipo: 'feature',
        descripcion:
          'FORMATO FÍSICO-FINANCIERO POR MESES (transpuesto): si la hoja trae actividades en filas y meses en columnas (Ene-26, Feb-26, 2026-01, «enero»…), se detecta la zona de meses, se resuelven años implícitos por secuencia (Dic→Ene suma un año) y se derivan la fecha de inicio (primer mes con valor), la fecha de fin (último mes) y el costo (suma de importes o columna Total). Los porcientos mensuales (≤100 con decimales o «%») NO se inventan como importes.',
      },
      {
        tipo: 'feature',
        descripcion:
          'FECHAS Y FILAS MÁS INTELIGENTES: el orden día/mes se infiere de TODO el archivo (si hay más evidencias de formato americano MM/DD/AAAA se cambia la interpretación, autocorrigiéndose cuando un componente supera 12); las filas de TOTALES («TOTAL», «SUBTOTAL», «GRAN TOTAL») y los encabezados de grupo sin plan («1. CIMENTACIÓN» en mayúsculas, sin fechas ni importe) se omiten con su motivo visible (casilla para conservarlas); y lo que falta se COMPLETA: inicio + duración → fin · fin − inicio → duración · fin + duración → inicio (con días contables de la modalidad del negocio). Los hitos se detectan por nombre o duración 0.',
      },
      {
        tipo: 'feature',
        descripcion:
          'OCR REAL EN EL IMPORTADOR DE IMAGEN: botón «Reconocer el texto automáticamente» — la imagen se preprocesa en el navegador (reescalado a ~2000 px, escala de grises y estiramiento de contraste) y se reconoce con tesseract.js en español+inglés, con barra de progreso por etapa. La primera vez se descarga el modelo de idioma (~15 MB, queda en caché). El texto crudo pasa por un LIMPIADOR específico: junta fechas partidas («05/01 / 2026»), corrige confusiones del OCR solo en tokens numéricos (O→0, I/l→1, Q→0), une «50 %», y elimina líneas de marco, títulos en mayúsculas y la fila de cabecera de la tabla. El resultado cae en el área de transcripción para revisarlo y corregirlo antes de importar — el OCR prepara el texto, no lo impone.',
      },
      {
        tipo: 'refactor',
        descripcion:
          'El asistente de Excel muestra un panel de «qué se detectó»: nivel de confianza (alta/media/baja), título del documento encontrado, fila de cabecera, cómo se asignó cada columna (por cabecera/contenido/manual), formato por meses, interpretación de fechas, filas completadas y filas omitidas con su motivo. El pegado rápido de texto se mantiene como alternativa (origen MANUAL).',
      },
    ],
  },
  // === v1.29.0 ===
  {
    version: '1.29.0',
    fecha: '2026-10-01',
    titulo: 'El plazo del objeto se extiende desde el propio cronograma de actividades',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'EXTENSIÓN DEL PLAZO DESDE EL CRONOGRAMA DE ACTIVIDADES: al importar un cronograma más largo (Excel o imagen) cuyas fechas se salen del plazo vigente, se ofrece la casilla «Extender el plazo del objeto a X → Y» — marcada, se importan TODAS las filas y el plazo de ejecución (fechaInicio/fechaFin) se actualiza en la misma operación del servidor, sin descartar datos y manteniendo el vínculo al 100 % de v1.28.2. Desmarcada, el comportamiento anterior: las filas fuera se descartan con su aviso. La ampliación SOLO ensancha (nunca estrecha) y cubre plan y fechas reales.',
      },
      {
        tipo: 'feature',
        descripcion:
          'El diálogo de crear/editar actividad ahora ofrece «Extender el plazo del objeto a X → Y» justo cuando la validación choca con el plazo: un clic amplía la ventana (solo hacia afuera), el calendario se relaja al nuevo rango y se confirma la ampliación antes de guardar; el servidor la aplica y valida contra el plazo nuevo. Además, si actividades YA guardadas quedan fuera de un plazo editado (p. ej. se estrechó desde el cronograma de ejecución), el panel del cronograma lo detecta y muestra el botón «Extender el plazo» que restaura el vínculo; el nuevo rango viaja de vuelta al detalle del objeto y a la consolidación de la obra.',
      },
    ],
  },
  // === v1.28.2 ===
  {
    version: '1.28.2',
    fecha: '2026-10-01',
    titulo: 'Vínculo al 100 % con el cronograma de ejecución del objeto y fin del texto superpuesto',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'VÍNCULO TOTAL CON EL PLANO DE EJECUCIÓN: TODAS las fechas de una actividad —inicio y fin planificados, inicio y fin reales— deben caer DENTRO del plazo del objeto definido en su cronograma de ejecución (fechaInicio → fechaFin). Ya no puede existir una fecha de actividad distinta a esa ventana: el formulario de la actividad limita el calendario al plazo y lo muestra siempre; el servidor (crear, editar e importar) rechaza o descarta con aviso claro cualquier fecha fuera de rango, indicando qué fecha y contra qué límite choca; las importaciones desde Excel e imagen marcan en rojo las filas fuera del plazo; y el Gantt dibuja los límites del plazo con la zona exterior sombreada, para ver de un vistazo que las actividades viven dentro.',
      },
      {
        tipo: 'fix',
        descripcion:
          'En la tabla de actividades, la cabecera de columnas usaba una etiqueta invisible (sr-only) como primer elemento de la grid; al no ocupar pista, «Actividad» caía en la columna de la casilla y quedaba SUPERPUESTO sobre «Plan» (y el resto de encabezados corría una columna). Ahora cada encabezado ocupa su pista exacta, el estado largo (p. ej. «Terminada 45d tarde») se recorta con puntos suspensivos en vez de invadir columnas vecinas, y la tabla desliza en horizontal en pantallas estrechas.',
      },
    ],
  },
  // === v1.28.1 ===
  {
    version: '1.28.1',
    fecha: '2026-10-01',
    titulo: 'Alineación del selector de tipo de cronograma con el filtro temporal',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'En la cabecera del cronograma de actividades, el selector de TIPO DE CRONOGRAMA y el FILTRO TEMPORAL (días/semanas/meses) quedaban a distinta altura: el filtro temporal salía desplazado hacia abajo porque la fila se alineaba por el borde inferior y la columna del selector de tipo es más alta (trae su pie de descripción de la vista). Ahora la fila se alinea por arriba y ambos controles quedan parejos, uno al lado del otro, con sus etiquetas a la misma altura. Corregido también en el espejo de escritorio.',
      },
    ],
  },
  // === v1.28.0 ===
  {
    version: '1.28.0',
    fecha: '2026-09-30',
    titulo:
      'Cronograma de actividades constructivas: Gantt, físico-financiero, curva S y red CPM con importación e informe de atrasos',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'NUEVO MÓDULO en el detalle de cada objeto de obra: el plazo del objeto se despliega en ACTIVIDADES CONSTRUCTIVAS (excavación, cimentación, estructura…) con su plan (fechas o duración en días contables de la modalidad vigente), su avance real (% y fechas reales) y su peso financiero. El plazo por objeto de v1.19.0 NO se toca: sigue intacto y consolidándose igual que siempre.',
      },
      {
        tipo: 'feature',
        descripcion:
          'SELECTOR DE TIPO DE CRONOGRAMA (mismo patrón del selector de modalidad de días, persistido por usuario): GANTT con barras de % de avance, hitos en rombo, flechas de dependencias, línea de hoy, ruta crítica resaltada, zoom día/semana/mes y fondo rayado de días no contables; FÍSICO-FINANCIERO mensual con plan/real físico (%) contra plan financiero y CERTIFICACIONES del objeto por mes; CURVA S con PV/EV/AC acumulados, línea de certificado acumulado y métricas EVM (SPI/CPI); y RED CPM con forward/backward pass, holguras totales, cadena crítica clicable y advertencia de ciclos.',
      },
      {
        tipo: 'feature',
        descripcion:
          'IMPORTACIÓN DE CRONOGRAMAS YA ELABORADOS: desde EXCEL/CSV (detección automática de columnas por encabezado con reasignación manual, parseo de fechas DD/MM/AAAA y seriales de Excel, números cubanos y americanos, vista previa editable) y desde IMAGEN (foto o captura del cronograma visible junto a un panel de transcripción con parser inteligente que detecta fechas, duraciones «45d»/«2 semanas», costos y porcentajes por tipo). Todo transaccional, con auditoría de cada importación (filas totales/importadas/advertencias).',
      },
      {
        tipo: 'feature',
        descripcion:
          'INFORME DE ACTIVIDADES ATRASADAS: al marcar actividades (casillas, o el botón «Marcar atrasadas»), el sistema detecta las que están atrasadas —vencidas, terminadas con atraso o con avance por detrás del plan— y explica cada atraso en DÍAS CONTABLES, SEMANAS y MESES CALENDARIO («213 días · 35.5 semanas · 8 meses y 10 días»), señala cuáles comprometen la RUTA CRÍTICA, y permite copiar el informe completo al portapapeles para pegarlo donde haga falta.',
      },
      {
        tipo: 'feature',
        descripcion:
          'DEPENDENCIAS ENTRE ACTIVIDADES con la gramática estándar de proyectos: Fin→Comienzo, Inicio→Inicio, Fin→Fin y Comienzo→Fin, con LAG en días contables (negativo = solape). El servidor RECHAZA vínculos que cierren ciclos (A→B→…→A) avisando con un mensaje claro; las fechas explícitas actúan como restricciones y las holguras negativas delatan planes que «no caben».',
      },
      {
        tipo: 'feature',
        descripcion:
          'VINCULACIÓN FINANCIERA AUTOMÁTICA: las certificaciones del objeto (módulo existente) cruzan solas al físico-financiero por mes y a la curva S como línea de certificado acumulado — sin duplicar ningún dato. Filtros temporales de días/semanas/meses para la granularidad de Gantt y curva.',
      },
      {
        tipo: 'refactor',
        descripcion:
          'Motor de cálculo 100% en el dominio puro (domain/cronograma-actividades.ts, compartido web + desktop, con 92 pruebas unitarias pasando): CPM con semántica inclusiva de barras, atrasos respetando la modalidad de conteo y feriados cubanos, curva S/EVM y parsers de importación. La BD solo guarda plan y real — jamás resultados calculados. Espejo desktop sincronizado.',
      },
    ],
  },
  // === v1.27.0 ===
  {
    version: '1.27.0',
    fecha: '2026-09-30',
    titulo: 'Visor de archivos integrado en TODOS los módulos que manejan PDF o imágenes',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'El visor de adjuntos (PDF con visor nativo + imágenes con zoom/rotación) ahora cubre TODOS los módulos donde se adjuntan archivos. NUEVOS MÓDULOS CUBIERTOS: el modo CREACIÓN de los formularios (facturas comerciales, facturas de servicio y certificaciones) ahora permite previsualizar los archivos recién subidos antes de guardar el documento (botón «Ver» o clic en la fila, con navegación entre varios archivos).',
      },
      {
        tipo: 'feature',
        descripcion:
          'EXPEDIENTES: la solicitud de servicio, el contrato de ejecución y cada documento del expediente (actas, planos, licencias…) incorporan el botón «Ver en la aplicación» junto al enlace externo existente; en los documentos, el visor permite navegar con ←/→ entre todos los archivos archivados del expediente.',
      },
      {
        tipo: 'feature',
        descripcion:
          'FOTOS DE OBRAS: el lightbox de la galería fotográfica ahora admite ZOOM (100–600%), ROTACIÓN de 90° y modo «ajustar a pantalla» con desplazamiento, igual que el visor — imprescindible para revisar detalles de avance de obra en fotos grandes.',
      },
      {
        tipo: 'feature',
        descripcion:
          'VALES, OFERTAS y PRESUPUESTOS/CERTIFICACIONES incorporan el botón de adjuntos (clip) en cada fila/tarjeta — el backend ya los soportaba pero la interfaz no ofrecía la función — con el gestor completo (subir PDF/imágenes, ver en el visor in-app y eliminar).',
      },
      {
        tipo: 'refactor',
        descripcion:
          'El componente del visor se generaliza: acepta cualquier archivo con URL + nombre (no requiere los metadatos completos del gestor de adjuntos), lo que permite reutilizarlo en expedientes, fotos y adjuntos pendientes. Se extrae el componente IMAGEN AMPLIABLE (zoom + rotación) reutilizable, y la lógica de carga del PDF vía blob local (v1.26.1) se conserva en todos los casos.',
      },
    ],
  },
  {
    version: '1.26.1',
    fecha: '2026-09-30',
    titulo: 'Corrección: los PDF del visor de adjuntos ya se visualizan en la web',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'CORREGIDO el error «Este contenido está bloqueado. Contacte con el dueño del sitio para arreglar el problema» al abrir un PDF en el visor de adjuntos desde la WEB: la política de seguridad del sitio (CSP) no incluía la directiva frame-src, de modo que default-src «self» bloqueaba el iframe hacia res.cloudinary.com. En la app de escritorio ya se había corregido en v1.26.0, pero el CSP web quedó pendiente. Ahora la CSP web permite frame-src con blob: y https://res.cloudinary.com.',
      },
      {
        tipo: 'fix',
        descripcion:
          'El visor ahora DESCARGA EL PDF EN SEGUNDO PLANO (fetch → Blob → URL local blob:) y lo muestra desde esa URL local, inmune a cabeceras restrictivas del CDN; además normaliza el tipo MIME a application/pdf (evita descargas accidentales cuando el CDN entrega octet-stream). Si la descarga falla —sin conexión, error de red o CORS—, el visor recurre automáticamente a la URL remota directa.',
      },
      {
        tipo: 'fix',
        descripcion:
          'El botón «Descargar» del visor aprovecha la copia local (blob) para forzar la DESCARGA REAL del archivo con su nombre original (antes, al ser un enlace cruzado, el navegador simplemente abría el PDF en una pestaña).',
      },
      {
        tipo: 'fix',
        descripcion:
          'La CSP de la app de ESCRITORIO (Tauri) se refuerza: frame-src admite también blob: y connect-src incorpora https://res.cloudinary.com, de modo que la descarga local del PDF funcione igual que en la web.',
      },
    ],
  },
  // === v1.26.0 ===
  {
    version: '1.26.0',
    fecha: '2026-09-30',
    titulo: 'Edición de facturas de servicio y visor de adjuntos integrado',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'EDICIÓN DE FACTURAS DE SERVICIO: cada tarjeta incorpora un botón «Editar» que abre el formulario precargado con todos los datos de la factura (categoría, número, fecha, monto, servicio y observaciones) y guarda los cambios vía PATCH; la API y el repositorio ahora aceptan también el CAMBIO DE CATEGORÍA, y la edición funciona sin conexión (la operación queda encolada como al crear o eliminar).',
      },
      {
        tipo: 'feature',
        descripcion:
          'NUEVO VISOR DE ADJUNTOS IN-APP (compartidos/visor-adjunto): los PDF y las imágenes adjuntas se visualizan dentro de la aplicación en un diálogo a pantalla casi completa — los PDF se muestran con el visor nativo del navegador en un iframe, y las imágenes admiten ZOOM (botones, doble clic y porcentaje), ROTACIÓN de 90°, modo «ajustar a pantalla» y desplazamiento al ampliar.',
      },
      {
        tipo: 'feature',
        descripcion:
          'El visor añade NAVEGACIÓN entre los varios archivos de un mismo documento (flechas en pantalla o teclado ←/→), metadatos visibles (tipo, tamaño, fecha y posición «n / total») y acciones de respaldo para ABRIR EN PESTAÑA NUEVA o DESCARGAR el archivo. En el gestor de adjuntos, la fila de cada archivo y el nuevo botón «Ver» (ojo) abren el visor, y las acciones ahora son visibles siempre en móvil (antes solo aparecían al pasar el cursor).',
      },
      {
        tipo: 'feature',
        descripcion:
          'El visor beneficia a TODOS los módulos que usan adjuntos (facturas de servicio, facturas comerciales, vales, ofertas, presupuestos, certificaciones y el modo edición de los formularios), ya que vive en el componente compartido del gestor de adjuntos.',
      },
      {
        tipo: 'fix',
        descripcion:
          'El CSP de la app de escritorio (Tauri) incorpora frame-src https://res.cloudinary.com para que los PDF alojados en Cloudinary puedan previsualizarse dentro del iframe del visor.',
      },
    ],
  },
  // === v1.25.0 ===
  {
    version: '1.25.0',
    fecha: '2026-09-29',
    titulo: 'Exportaciones PDF ultraprofesionales: nueva identidad visual y datos completos',
    cambios: [
      {
        tipo: 'feature',
        descripcion:
          'NUEVO KIT DE DISEÑO PDF COMPARTIDO (compartidos/pdf-kit) que unifica la identidad visual de TODAS las exportaciones: cabecera de marca con monograma CH, franjas de acento, título y subtítulo dentro de la banda oscura, metadatos de emisión, secciones numeradas con barra de color, tarjetas KPI con auto-ajuste de texto, gráfico de barras vectorial con doble serie y leyenda, tablas homologadas, estados vacíos elegantes y pie de página con paginación «Página X de Y» en todas las hojas.',
      },
      {
        tipo: 'feature',
        descripcion:
          'El INFORME DE OBJETO DE OBRA incorpora los datos que faltaban: habitaciones totales y fecha de registro en datos generales, tabla de VALORES Y SUPLEMENTOS (contrato inicial + 4 suplementos + total), 8 KPIs financieros (bruto, descuento de materiales, pendiente de pago y cantidad de certificaciones), el % CERTIFICADO DEL VALOR CONTRATADO con semáforo, la EVOLUCIÓN MENSUAL en gráfico de barras certificado/pagado, observaciones y constructor de cada certificación, el detalle de VALES DE SALIDA del almacén con cliente e importe, la modalidad de conteo del informe de ejecución y el tamaño de los adjuntos.',
      },
      {
        tipo: 'feature',
        descripcion:
          'El REPORTE DE OBJETO del módulo Obras ahora imprime las CERTIFICACIONES reales del objeto (antes llegaban vacías y la sección nunca se imprimía) con totales y estado coloreado, además del CRONOGRAMA (inicio, plazo, terminación real y estado), los NIT del constructor y la entidad inversionista, el total pagado y pendiente de pago, el % certificado del valor contratado, la fecha de registro y la ALERTA DE SOBREGIRO destacada en rojo.',
      },
      {
        tipo: 'feature',
        descripcion:
          'La COMPARATIVA DE OBJETOS DEL EJERCICIO añade la DISTRIBUCIÓN POR ESTADO (sobregirados, en presupuesto, sin certificar y completos) con porcentajes y colores semáforo, el RANKING de los 5 objetos más certificados, el TOP DE CONSTRUCTORES por volumen con % del certificado total, y en la tabla por objeto: constructor, cantidad de certificaciones, % pagado y estado coloreado.',
      },
      {
        tipo: 'feature',
        descripcion:
          'El ESTADO DE CERTIFICACIONES usa los datos que estaban sin consumir: desglose PAGADAS/PENDIENTES en KPIs, MEDIA MENSUAL certificada, y en la tabla pivote el constructor y la cantidad de certificaciones por objeto y el % del total; la fila TOTALES se reorganiza y las columnas de importes se redimensionan para que nada se desborde.',
      },
      {
        tipo: 'feature',
        descripcion:
          'El INFORME DE FACTOR CALCULADO añade por certificación el VALOR CERTIFICADO y el DESCUENTO DE MATERIALES con subtotales por constructor, sello CONFIDENCIAL como insignia ámbar en cabecera y pie, y las tarjetas de factores (global y personalizados) con barra de color.',
      },
      {
        tipo: 'feature',
        descripcion:
          'Las CARTAS LÍMITES POR ESPECIALIDAD incorporan la FECHA DE EMISIÓN, el ESTADO, las observaciones, el valor DECLARADO frente al calculado (con nota cuando difieren), la cantidad de partidas por carta en el resumen, y los importes respetan la MONEDA de cada carta (CUP/USD) en partidas y totales.',
      },
      {
        tipo: 'fix',
        descripcion:
          'En las tablas densas (comparativa, pivote, factor, certificaciones) los importes se muestran sin el sufijo «CUP» — la moneda se declara en una nota al pie de la tabla — eliminando los desbordes y ajustes de texto en columnas estrechas; las etiquetas del gráfico se dibujan dentro de la barra cuando no hay espacio encima; y la columna Constructor de la pivote absorbe la holgura de la página apaisada.',
      },
    ],
  },
  // === v1.24.0 ===
  {
    version: '1.24.0',
    fecha: '2026-09-26',
    titulo: 'Corrección del desbordamiento del conteo de días y % certificado del valor contratado',
    cambios: [
      {
        tipo: 'fix',
        descripcion:
          'CORREGIDO EL DESBORDAMIENTO del selector de conteo de días (sábados hábiles / lunes a viernes / calendario), tanto en el cronograma de la OBRA como en el del detalle del OBJETO de obra: el disparador espejaba también la descripción larga de la opción y medía ~380 px, sobresaliendo de la grilla que lo contiene. Ahora muestra solo la etiqueta de la modalidad activa (144 px), el menú crece hacia adentro de la tarjeta y las descripciones se leen únicamente en el menú desplegado.',
      },
      {
        tipo: 'feature',
        descripcion:
          'La estadística TOTAL CERTIFICADO del resumen financiero — en el detalle de la obra (consolidado y por objeto) y en el detalle de cada objeto de obra — incorpora un pequeño diálogo (píldora con icono): X % DEL VALOR CONTRATADO, calculado en vivo (total certificado / valor contratado), con el detalle de los importes certificados y contratados y lo que queda por certificar. La píldora cambia de tono al 100 % exacto (cian) y en sobregiro > 100 % (rojo), y muestra «N/D» si falta el valor contratado.',
      },
    ],
  },
  // === v1.23.0 ===
  {
    version: '1.23.0',
    fecha: '2026-09-26',
    titulo: 'Informe de Ejecución de Inversiones y estadísticas del cronograma',
    cambios: [
      { tipo: 'feature', descripcion: 'NUEVO INFORME DE EJECUCIÓN DE INVERSIONES en el detalle de cada objeto de obra (debajo de las Estructuras de Área de Ejecución): registro periódico del estado de la inversión que congela al elaborarlo la fecha, el inversionista configurado en el objeto, el operador (cadena hotelera de la obra), el nombre del objeto, el ejecutor (constructor contratado), la información del cronograma (inicio, terminación, plan 100% días totales, real % días transcurridos y la situación — X días atrasados o en fecha X días pendientes) y la redacción del estado de la inversión, del estado de los suministros y de las afectaciones. Los informes quedan guardados por fecha de elaboración (del más reciente al más antiguo) y pueden contraerse/expanderse o retirarse.' },
      { tipo: 'feature', descripcion: 'El ÚLTIMO informe de ejecución de cada objeto se incorpora automáticamente a la FICHA DE OBJETOS del módulo Informes — nueva sección con actores, cronograma y redacción — y a la exportación a PDF del informe, con salto de página controlado.' },
      { tipo: 'feature', descripcion: 'El cronograma de ejecución ahora muestra MÁS ESTADÍSTICAS además del porcentaje: días de plazo (plan 100%), días transcurridos (real), restantes o de atraso y el avance real — en la unidad de la modalidad activa — tanto en el detalle del objeto como en el consolidado de la obra.' },
      { tipo: 'feature', descripcion: 'REGISTRO DEL PLAZO POR DURACIÓN: al dar la fecha de inicio se puede definir la terminación por DURACIÓN en días (ej. inicio X + 180 días) y el sistema CALCULA la fecha de terminación según la modalidad de conteo activa (calendario, sábados hábiles, lunes a viernes), con vista previa en vivo antes de guardar. La vía por fecha directa sigue disponible y muestra su duración equivalente.' },
      { tipo: 'fix', descripcion: 'El menú del selector de conteo de días ya no se desborda fuera de la tarjeta que lo contiene: su anchura se ajusta al disparador, se alinea hacia adentro y el selector se adapta al ancho disponible en móviles.' },
    ],
  },
  // === v1.22.0 ===
  {
    version: '1.22.0',
    fecha: '2026-09-26',
    titulo: 'Capa 1 · UI Nivel Dios: primitivos de marca',
    cambios: [
      { tipo: 'feature', descripcion: 'BOTONES de marca: el botón primario ahora lleva un degradado violeta con glow de elevación que respira al pasar el cursor (sombra e2→e4 del sistema de diseño) y una micro-interacción de presión. Nueva variante "neon" para acciones destacadas: relleno violeta con aro cian y máximo brillo, ideal para el botón principal de cada pantalla.' },
      { tipo: 'feature', descripcion: 'CAMPOS con focus ring de marca: inputs, áreas de texto y selectores encienden al enfocarse un anillo violeta con halo suave, y su borde insinúa la marca al pasar el cursor. La coherencia llega a TODOS los formularios de la app de una sola vez, sin tocar pantalla por pantalla.' },
      { tipo: 'feature', descripcion: 'TARJETAS glassmorphism: las tarjetas adoptan un acabado de vidrio real (fondo translúcido + desenfoque) sobre los gradientes del fondo; nueva variante "glass" con desenfoque mayor, borde de luz y línea de brillo superior para tarjetas protagonistas. Sin soporte de desenfoque, el acabado degrada con elegancia.' },
      { tipo: 'refactor', descripcion: 'La identidad visual ya no vive solo en pantallas puntuales (login, dashboard): los primitivos compartidos (button, card, input, textarea, select) la llevan a cada módulo — la regla de oro del plan (un extraño no distingue qué módulo programó qué pantalla) da otro paso. El contraste AA de Sprint 4 se conserva intacto.' },
    ],
  },
  // === v1.21.0 ===
  {
    version: '1.21.0',
    fecha: '2026-09-26',
    titulo: 'Modalidad de conteo de días: sábados hábiles por defecto',
    cambios: [
      { tipo: 'feature', descripcion: 'Nueva MODALIDAD DE CONTEO de los plazos del cronograma, elegible desde un selector en la cabecera de las secciones del cronograma (objeto y obra): "Sábados hábiles" (NUEVA POR DEFECTO — los sábados consumen plazo, solo descansan domingos y feriados), "Lunes a viernes" (sábados, domingos y feriados no consumen) y "Días calendario" (todos los días consumen). La preferencia se recuerda en el dispositivo y se aplica al instante en listas, detalles y el consolidado de la obra.' },
      { tipo: 'feature', descripcion: 'El INFORME del objeto respeta la misma modalidad: la sección "Cronograma de ejecución" se recalcula con el conteo elegido y muestra con qué regla se contaron los días (transparencia del cálculo). La exportación a PDF incluye la fila "Conteo de días" con la regla aplicada.' },
      { tipo: 'fix', descripcion: 'Corregido el conteo para el sector construcción: v1.20.0 excluía los sábados del plazo; a partir de ahora el conteo por defecto los considera hábiles, y modalidades alternativas quedan disponibles sin tocar código.' },
      { tipo: 'refactor', descripcion: 'Todo el cálculo del dominio (estado, adelantos, atrasos, restantes y barra de avance) es paramétrico a la modalidad: una sola fuente de verdad compartida por web, desktop e informes. Los textos ("días hábiles" / "días calendario") se adaptan a la modalidad activa.' },
    ],
  },
  // === v1.20.0 ===
  {
    version: '1.20.0',
    fecha: '2026-09-25',
    titulo: 'Plazos en días hábiles y cronograma en el informe del objeto',
    cambios: [
      { tipo: 'feature', descripcion: 'Todos los plazos del cronograma de ejecución se cuentan ahora en DÍAS HÁBILES: sábados, domingos y feriados oficiales de Cuba (1 y 2 de enero, 1 de mayo, 25-27 de julio, 10 de octubre, 25 de diciembre y Viernes Santo) no consumen plazo. Si la fecha de terminación cae en día no hábil, el plazo se corre al día hábil siguiente.' },
      { tipo: 'feature', descripcion: 'La barra de avance del cronograma también se mide en días hábiles: no avanza durante los fines de semana ni feriados, reflejando el consumo real del plazo.' },
      { tipo: 'feature', descripcion: 'El INFORME de cada objeto de obra (módulo Informes) incorpora una nueva sección "Cronograma de ejecución": estado con badge, fechas de inicio, plazo y terminación real, avance del plazo y descripción del cumplimiento — todo contado en días hábiles. La exportación a PDF del informe incluye la misma sección.' },
      { tipo: 'feature', descripcion: 'Nuevas alertas en el informe del objeto: cronograma atrasado (días hábiles de atraso), terminado con atraso y aviso de vencimiento próximo (5 o menos días hábiles restantes).' },
      { tipo: 'refactor', descripcion: 'La vista previa del diálogo "Marcar objeto como terminado" usa ahora la misma lógica del dominio que el estado final (una sola fuente de verdad), mostrando exactamente el resultado que quedará registrado.' },
    ],
  },
  {
    version: '1.19.0',
    fecha: '2026-09-25',
    titulo: 'Cronograma de ejecución por objeto de obra',
    cambios: [
      { tipo: 'feature', descripcion: 'Nuevo cronograma de ejecución en el detalle de cada OBJETO de obra: registre la fecha de inicio y la fecha de terminación (plazo) y siga su cumplimiento en una línea de tiempo con porcentaje del plazo transcurrido.' },
      { tipo: 'feature', descripcion: 'Marcador de objeto terminado: al marcarlo se registra la fecha real de terminación y el cronograma culmina en esa fecha. Si termina en o antes del plazo, el objeto CUMPLIÓ el cronograma (con días de adelanto si terminó antes); si termina después, queda registrado como terminado con X días de atraso.' },
      { tipo: 'feature', descripcion: 'Estado del cronograma calculado en vivo mientras el objeto no se marca como terminado: EN TÉRMINO con X días restantes si el plazo sigue vigente, o ATRASADO por X días si el plazo ya venció. Badge compacto de estado en la tarjeta de cada objeto dentro del detalle de la obra.' },
      { tipo: 'feature', descripcion: 'La OBRA no registra su propio cronograma: lo CONSOLIDA automáticamente a partir de las fechas de sus objetos — la fecha de inicio es la más antigua registrada en sus objetos y la de terminación la más lejana; la obra se considera terminada cuando todos sus objetos lo están. Se muestra como sección de solo lectura en el detalle de la obra, con el resumen "X de N objetos terminados".' },
      { tipo: 'feature', descripcion: 'Columna "Cronograma" en la lista de obras con el estado consolidado de cada obra (badge compacto) y ordenación por fecha de plazo. Objetos terminados se pueden reabrir. Todas las operaciones del cronograma funcionan también offline (se encolan y sincronizan).' },
    ],
  },
  {
    version: '1.18.0',
    fecha: '2026-09-02',
    titulo: 'Pantalla de expediente detallado por objeto de obra',
    cambios: [
      { tipo: 'feature', descripcion: 'Nueva pantalla de Expediente Detallado: cada objeto de obra tiene su propia pantalla con todo el expediente en cronología (8 pasos numerados sobre línea de tiempo).' },
      { tipo: 'feature', descripcion: 'Progreso visual del expediente: las tarjetas de objeto muestran badges de avance (Solicitud, Contrato y N documentos) que se van marcando a medida que se crean los elementos.' },
      { tipo: 'feature', descripcion: 'Nuevo paso 3 — Documentos del Expediente: gestión completa de los 15 tipos de documento (actas, planos, licencias, cronogramas, etc.) con título, descripción, fecha y archivo opcional (PDF/imagen) subido a Cloudinary.' },
      { tipo: 'feature', descripcion: 'Resumen integrado del expediente: cartas límites (resumen + gestión embebida), áreas de ejecución, certificaciones (con estado de pago), registro fotográfico (galería) y almacén vinculado (vales y facturas comerciales).' },
      { tipo: 'feature', descripcion: 'Gestión del estado del expediente (Abierto / En revisión / Cerrado) con observaciones directamente desde el encabezado de la pantalla.' },
      { tipo: 'feature', descripcion: 'KPIs financieros del objeto en la parte superior: total contratado, total certificado, pendiente por facturar (con alerta de sobregiro) y pagado/pendiente de pago.' },
      { tipo: 'refactor', descripcion: 'Secciones de Solicitud y Contrato extraídas a expediente-secciones.tsx para reutilización; endpoint POST /api/expedientes/[id]/documentos ampliado para aceptar multipart con archivo.' },
    ],
  },
  // === v1.17.0 ===
  {
    version: '1.17.0',
    fecha: '2026-08-24',
    titulo: 'Modo offline completo en TODOS los viewmodels',
    cambios: [
      { tipo: 'feature', descripcion: 'Migrados 100% de los viewmodels a modo offline. Las mutaciones se encolan automáticamente en IndexedDB cuando no hay conexión y se sincronizan al recuperarla.' },
      { tipo: 'feature', descripcion: 'Nuevo helper ejecutarOEncolar() (src/presentation/hooks/ejecutar-o-encolar.ts) que centraliza la lógica: si online → fetch normal; si offline → encola + toast informativo.' },
      { tipo: 'feature', descripcion: 'Módulos migrados (creación, edición y eliminación): Obras (crear, actualizar, eliminar, restaurar), Objetos (crear, actualizar, eliminar), Presupuestos (crear, actualizar, eliminar), Certificaciones (crear, actualizar, eliminar, togglePagada), Vales (crear, actualizar, eliminar, materiales), Ofertas Comerciales (crear, actualizar, eliminar), Facturas Comerciales (crear, actualizar, eliminar), Facturas Servicio (crear, eliminar), Cartas Límites (crear, actualizar, eliminar + items), Áreas de Ejecución (crear, actualizar, eliminar + cantidades), Configuración (crear, actualizar, eliminar), Fotos (actualizar metadatos, eliminar). El upload binario de fotos sigue requiriendo online.' },
      { tipo: 'refactor', descripcion: 'Patrón unificado: cuando una mutación se encola offline, devuelve null en lugar del objeto creado. Los componentes UI deben manejar este caso (mostrar toast en vez de navegación automática al nuevo recurso).' },
    ],
  },
  // === v1.16.0 ===
  {
    version: '1.16.0',
    fecha: '2026-08-24',
    titulo: 'Modo Offline Real conectado a UI',
    cambios: [
      { tipo: 'fix', descripcion: 'BUG: los botones de crear/editar usaban `disabled={offline}` directamente, impidiendo trabajar aunque la infraestructura de cola offline existía. Se eliminó el disabled en 6 módulos: Obras, Certificaciones, Presupuestos (2 botones), Facturas Comerciales, Facturas Servicio. Las fotos siguen bloqueadas offline (requieren subir binarios).' },
      { tipo: 'feature', descripcion: 'OfflineBanner rediseñado: cambió de rojo destructivo a ámbar warning con mensaje "Puedes seguir trabajando. Las operaciones se guardarán cuando recuperes conexión." en vez de "está deshabilitada".' },
      { tipo: 'feature', descripcion: 'Botones principales ahora muestran "(offline)" al lado del label cuando no hay conexión, para indicar al usuario que la operación se encolará.' },
      { tipo: 'feature', descripcion: 'useCrearObra migrado a usar navigator.onLine para detectar offline automáticamente y encolar en IndexedDB en vez de hacer fetch fallido.' },
      { tipo: 'feature', descripcion: 'Nuevo hook genérico useOfflineMutation (src/presentation/hooks/use-offline-mutation.ts) que envuelve useMutation para encolar operaciones automáticamente cuando offline. Muestra toast "Operación encolada".' },
      { tipo: 'fix', descripcion: 'useSyncManager ahora escucha también el evento window.online como respaldo al contexto, con delay de 500ms para asegurar que el contexto se actualice antes de procesar la cola.' },
    ],
  },
  // === v1.15.0 ===
  {
    version: '1.15.0',
    fecha: '2026-08-24',
    titulo: 'Fix bug soft-delete + Paginación objetos + Zod validation',
    cambios: [
      { tipo: 'fix', descripcion: 'BUG CRÍTICO: el módulo Obras no mostraba obras porque el repositorio filtraba deletedAt:null pero la columna no existía en Neon. Causa: el postinstall cambió a prisma generate solo, no sincronizaba schema. Solución: revertido a prisma db push --accept-data-loss (seguro porque solo AÑADIMOS columnas) + creación de migración SQL explícita para deletedAt.' },
      { tipo: 'feature', descripcion: 'Paginación server-side en Objetos: endpoint GET /api/obras/[id]/objetos?page=1&pageSize=20&q=busqueda. Repositorio listarPaginadoPorObraYEjercicio() con Promise.all. Hook useObjetosObraPaginado.' },
      { tipo: 'feature', descripcion: 'Schemas Zod centralizados en src/lib/validation-schemas.ts: crearObraSchema, crearObjetoSchema, crearCartaLimiteSchema, crearItemCartaSchema, crearAreaSchema, crearCantidadAreaSchema, crearCertificacionSchema, crearValeSchema, crearConfiguracionSchema. Helper formatZodErrors().' },
      { tipo: 'feature', descripcion: 'Migrados 3 endpoints críticos a Zod + apiSuccess/apiError: POST /api/obras, POST /api/cartas-limites, POST /api/areas-ejecucion. Validación robusta con mensajes de error por campo.' },
      { tipo: 'refactor', descripcion: 'Interfaz IObjetoObraRepository: nuevo método listarPaginadoPorObraYEjercicio. Implementación en PrismaObjetoObraRepository con Promise.all para findMany + count en paralelo.' },
      { tipo: 'refactor', descripcion: '3 endpoints migrados a usar logger.exception() y apiSuccess/apiError helpers en vez de console.error + NextResponse.json directo.' },
    ],
  },
  // === v1.14.0 ===
  {
    version: '1.14.0',
    fecha: '2026-08-23',
    titulo: 'Auditoría final: logger, tipos API, paginación, exports PDF/Excel',
    cambios: [
      { tipo: 'feature', descripcion: 'Logger estructurado (src/lib/logger.ts): reemplaza console.error/log con JSON en producción y formato legible con colores en desarrollo. Método logger.exception() para errores capturados.' },
      { tipo: 'feature', descripcion: 'Tipado end-to-end de API (src/lib/api-response.ts): helpers apiSuccess<T>, apiError, apiValidationError, apiUnauthorized, apiForbidden, apiNotFound, apiServerError. Convención { ok, data } / { error, code, details }.' },
      { tipo: 'feature', descripcion: 'Signed URLs para Cloudinary: helper generarUrlFirmada(publicId, expiraSegundos=3600) y esAssetAuthenticado() en cloudinary.ts. Listo para migrar assets a modo authenticated cuando se requiera.' },
      { tipo: 'feature', descripcion: 'Paginación server-side en Obras: endpoint GET /api/obras?page=1&pageSize=20&q=busqueda. Repositorio listarPaginado() con filtros y total. Hook useObrasPaginado() en viewmodel. Compatibilidad hacia atrás: sin ?page= devuelve todo.' },
      { tipo: 'feature', descripcion: 'Exportación PDF de Cartas Límites: genera PDF profesional con portada, resumen por especialidad y tabla detallada de partidas por carta. Helper exportarCartasLimitesPDF en informes/export-cartas-pdf.ts.' },
      { tipo: 'feature', descripcion: 'Botón "Exportar PDF" en panel de Cartas Límites (junto a Nueva Carta).' },
      { tipo: 'feature', descripcion: 'Exportación Excel en Certificaciones: botón Excel con 11 columnas (fecha, mes, constructor, contrato, factura, valor, descuento, total, factor, pagada, observaciones).' },
      { tipo: 'feature', descripcion: 'Exportación Excel en Inventario: botón Excel con 6 columnas (referencia, descripción, UM, cantidad, disponible, costo).' },
      { tipo: 'feature', descripcion: 'Exportación Excel en Vales de Salida: botón Excel con 11 columnas (fecha, cliente, entregado a, solicitado por, elaborado por, aprobado por, obra, objeto, estado, asociado a oferta, observaciones).' },
      { tipo: 'refactor', descripcion: 'Interfaz IObraRepository: nuevo método listarPaginado con tipos. Implementación en PrismaObraRepository con Promise.all para findMany + count en paralelo.' },
    ],
  },
  // === v1.13.0 ===
  {
    version: '1.13.0',
    fecha: '2026-08-23',
    titulo: 'Modo Offline Real + Reportes Comparativos + Dashboard Cartas vs Áreas',
    cambios: [
      { tipo: 'feature', descripcion: 'Modo Offline Real con IndexedDB: las operaciones de escritura se encolan en el navegador cuando no hay conexión y se sincronizan automáticamente al recuperarla. Store en src/lib/offline-store.ts + hook useSyncManager.' },
      { tipo: 'feature', descripcion: 'Badge de operaciones pendientes en el indicador de conexión: muestra cuántas operaciones hay en cola. Clic para forzar sincronización cuando hay conexión.' },
      { tipo: 'feature', descripcion: 'Banner offline mejorado: informa cuántas operaciones están en cola y que se guardarán al recuperar conexión (en vez de bloquear la escritura).' },
      { tipo: 'feature', descripcion: 'Hook usePuedeEscribir ahora permite escribir offline (las ops se encolan). Hook nuevo usePuedeEscribirEstricto para módulos que requieren online real (ej: adjuntos binarios).' },
      { tipo: 'feature', descripcion: 'Nuevo informe: Comparativo de Ejercicios. Compara año A vs año B mostrando obras, objetos, valor contratado, certificado, pendiente y variación absoluta y porcentual. Top 10 obras con mayor crecimiento.' },
      { tipo: 'feature', descripcion: 'Endpoint /api/informes/comparativo con auto-detección de los 2 últimos ejercicios si no se especifican.' },
      { tipo: 'feature', descripcion: 'Nuevo dashboard: Cartas Límites vs Áreas de Ejecución. Por cada especialidad muestra valor límite, ejecutado, pendiente, % ejecución y semáforo (verde <80%, amarillo 80-100%, rojo >100%).' },
      { tipo: 'feature', descripcion: 'Endpoint /api/informes/cartas-vs-areas con totales generales y ranking por semáforo (rojos primero).' },
      { tipo: 'feature', descripcion: 'Componente CartasVsAreasPanel integrado en el detalle de cada objeto, debajo de Áreas de Ejecución. Muestra barra de progreso general y detalle por especialidad.' },
      { tipo: 'refactor', descripcion: 'Hook useSyncManager escucha cambios de estado online/offline y procesa cola FIFO automáticamente. Invalida todas las queries de TanStack Query al finalizar.' },
    ],
  },
  // === v1.12.0 ===
  {
    version: '1.12.0',
    fecha: '2026-08-23',
    titulo: 'Soft-delete, Undo, Excel export, memoización y búsqueda',
    cambios: [
      { tipo: 'feature', descripcion: 'Soft-delete en Obra y ObjetoObra: al eliminar, se marca con deletedAt en vez de borrar físicamente. Sigue en la BD para auditoría y posible restauración.' },
      { tipo: 'feature', descripcion: 'Botón "Deshacer" en toast tras eliminar obra: 8 segundos para revertir la eliminación sin tener que ir a la papelera.' },
      { tipo: 'feature', descripcion: 'Endpoint POST /api/obras/[id]/restaurar y /api/objetos/[id]/restaurar para restaurar recursos soft-deleted.' },
      { tipo: 'feature', descripcion: 'Exportación Excel (.xlsx) del listado de Obras con todas las columnas relevantes. Helper reutilizable `exportarExcel` y `exportarExcelSimple` en src/lib/export-excel.ts.' },
      { tipo: 'feature', descripcion: 'Búsqueda local en certificaciones: input que filtra por factura, mes, constructor, contrato u observaciones. Aparece solo cuando hay más de 3 certificaciones.' },
      { tipo: 'refactor', descripcion: 'ObjetoCard envuelto en React.memo para evitar re-renders innecesarios cuando el listado de objetos cambia.' },
      { tipo: 'refactor', descripcion: 'Repositorios Obra y ObjetoObra filtran automáticamente deletedAt: null en todos los queries. Métodos nuevos: restaurar() y eliminarDefinitivo().' },
    ],
  },
  // === v1.11.0 ===
  {
    version: '1.11.0',
    fecha: '2026-08-23',
    titulo: 'Auditoría técnica: seguridad, performance y accesibilidad',
    cambios: [
      { tipo: 'breaking', descripcion: 'JWT_SECRET ahora es OBLIGATORIO (mínimo 32 caracteres). Si no está definido, la app falla al arrancar en lugar de usar un secreto hardcoded inseguro.' },
      { tipo: 'fix', descripcion: 'Eliminado `prisma db push --accept-data-loss` del postinstall. Era peligroso: podía borrar datos en producción si alguien ejecutaba `npm install` en el servidor. Ahora solo hace `prisma generate`.' },
      { tipo: 'fix', descripcion: 'Corregido WCAG 1.4.4: eliminado `maximumScale: 1` y `userScalable: false` del viewport. Usuarios con baja visión ahora pueden hacer zoom en móvil.' },
      { tipo: 'fix', descripcion: 'POST /api/adjuntos ahora valida que el refId pertenezca al ejercicio activo. Antes cualquiera podía adjuntar archivos a cualquier documento por ID.' },
      { tipo: 'fix', descripcion: 'Eliminado `dotenv.config()` redundante de lib/db.ts. Next.js ya carga .env* automáticamente; el código manual podía causar orden de inicialización impredecible en serverless.' },
      { tipo: 'fix', descripcion: 'Eliminado `export { usuarioRepository }` del route handler de /api/usuarios (anti-patrón App Router). Si alguien lo necesita, debe importarlo desde data/repositories.' },
      { tipo: 'feature', descripcion: 'Nuevo helper `src/lib/format.ts` con formatCUP, formatNumero, formatCantidad, formatDate, formatBytes, formatPorcentaje, parseFormatted, formatWithThousands y calcularMes. Elimina las 22+17 duplicaciones de helpers de formato esparcidas por la codebase.' },
      { tipo: 'feature', descripcion: 'Nuevo helper `src/lib/api-fetch.ts` con `apiFetch<T>()` tipado genérico para reemplazar el patrón repetitivo `fetch + json + error handling + cast` que aparecía 60+ veces.' },
      { tipo: 'feature', descripcion: 'Nuevo módulo `src/infrastructure/auth/authorization.ts` con helpers `requiereSesion()`, `requiereRol()`, `requiereSesionYEjercicio()`, `requiereRolYEjercicio()` y `validarPertenenciaEjercicio()`. Centraliza validaciones de autorización que antes estaban inline.' },
      { tipo: 'feature', descripcion: 'Galería de fotos migrada a `next/image` con `remotePatterns` para Cloudinary. Optimización automática de formato WebP, lazy-loading y redimensionado. Reduce peso en móviles ~90%.' },
      { tipo: 'feature', descripcion: 'POST /api/almacen/vales optimizado con `agregarMaterialesLote` (createMany) + `descontarLote` (transacción). Reduce de 2N queries a 2 queries fijas para cualquier número de materiales.' },
      { tipo: 'feature', descripcion: 'Alertas automáticas ahora se ejecutan en background (no bloquean el GET de notificaciones). Nuevo endpoint /api/cron/alertas para Vercel Cron cada hora con protección por CRON_SECRET.' },
      { tipo: 'feature', descripcion: 'Nuevos componentes Skeleton en `src/presentation/components/skeletons/`: ObrasListSkeleton, ObjetosListSkeleton, ObjetoDetalleSkeleton, TablaSkeleton. Reemplazan spinners por placeholders estructurados.' },
      { tipo: 'feature', descripcion: 'Añadidos aria-labels en botones de navegación del lightbox de fotos (anterior/siguiente). Mejora accesibilidad para lectores de pantalla.' },
      { tipo: 'refactor', descripcion: 'Eliminado `cache: \'no-store\'` redundante de 19 viewmodels. TanStack Query con staleTime:30s ya controla la frescura; el no-store era contraproducente y obligaba a re-fetchear en cada montaje.' },
      { tipo: 'refactor', descripcion: 'Añadidos índices compuestos en schema.prisma: Notificacion(ejercicioId, leida), CertificacionObra(objetoObraId, ejercicioId, estado) y (fecha, ejercicioId), AdjuntoDocumento(createdAt). Mejora queries de informes y notificaciones.' },
    ],
  },
  // === v1.10.1 ===
  {
    version: '1.10.1',
    fecha: '2026-08-22',
    titulo: 'Catálogo configurable de Actividades de Ejecución',
    cambios: [
      { tipo: 'feature', descripcion: 'Nuevo tipo de configuración ACTIVIDAD_EJECUCION: gestione desde Configuración → Listas desplegables → Actividades de Ejecución todas las actividades típicas (enchape de gres cerámico en piso, pintura vinil en paredes, etc.) con su unidad de medida' },
      { tipo: 'feature', descripcion: 'Al crear o editar una cantidad en una sub-área, ahora se usa una lista desplegable con las actividades configuradas; al seleccionar una, la unidad se rellena automáticamente' },
      { tipo: 'feature', descripcion: 'Opción "+ Otro (escribir manual)" para registrar actividades no catalogadas sin tener que salir del formulario' },
      { tipo: 'feature', descripcion: 'Si no hay actividades configuradas, se muestra un mensaje guía con instrucciones para crearlas' },
      { tipo: 'refactor', descripcion: 'Eliminado el catálogo estático TIPOS_TRABAJO_SUGERIDOS del viewmodel; ahora el catálogo vive en la base de datos y es configurable por el usuario' },
      { tipo: 'fix', descripcion: 'Endpoint /api/configuracion ahora acepta el tipo ACTIVIDAD_EJECUCION' },
    ],
  },
  // === v1.10.0 ===
  {
    version: '1.10.0',
    fecha: '2026-08-22',
    titulo: 'Cartas Límites por Especialidad + Estructura de Áreas de Ejecución',
    cambios: [
      { tipo: 'feature', descripcion: 'Nuevo módulo Cartas Límites por Especialidad (basado en NC 1134:2012 y Resolución 153/2025 del MICONS): un objeto puede tener una carta por cada especialidad (Arquitectura, Estructural, Eléctrica, Hidrosanitaria, Climatización, Ventilación, Comunicaciones, Gas, Urbanismo, Especial)' },
      { tipo: 'feature', descripcion: 'Cada carta límite incluye partidas con código, descripción, unidad, cantidad, precio unitario y valor total calculado automáticamente' },
      { tipo: 'feature', descripcion: 'Cartas con flujo de estados BORRADOR → EMITIDO → APROBADO, fecha de emisión, elaborado por, aprobado por y observaciones' },
      { tipo: 'feature', descripcion: 'Tabla de partidas editable inline: haga clic en el lápiz para editar cualquier campo directamente sin abrir un modal' },
      { tipo: 'feature', descripcion: 'Nuevo módulo Estructura de Áreas de Ejecución: árbol jerárquico Área → Sub-área → Cantidades por tipo de trabajo' },
      { tipo: 'feature', descripcion: 'Catálogo inteligente de 17 tipos de trabajo predefinidos (Piso, Enchape paredes, Pintura, Cielo falso, Carpintería, Hormigón, Acero, etc.) con unidad sugerida + opción de tipo personalizado' },
      { tipo: 'feature', descripcion: 'Vinculación opcional de cada cantidad con una especialidad de carta límite (permite cruzar datos entre módulos)' },
      { tipo: 'feature', descripcion: 'Resumen agregado por tipo de trabajo: totales de cantidad y valor consolidados a nivel de objeto' },
      { tipo: 'feature', descripcion: 'Árbol expandible/colapsable con conectores visuales, soporte hasta 4 niveles de profundidad' },
      { tipo: 'feature', descripcion: 'Integración de ambos paneles en el detalle de cada objeto de obra, debajo de Certificaciones' },
      { tipo: 'refactor', descripcion: 'Modelos Prisma CartaLimite, CartaLimiteItem, AreaEjecucion y AreaCantidad con borrado en cascada y aislamiento por ejercicio contable' },
      { tipo: 'refactor', descripcion: 'Valor total de cada carta y área se recalcula automáticamente al añadir/editar/eliminar ítems' },
    ],
  },
  // === v1.9.3 ===
  {
    version: '1.9.3',
    fecha: '2026-08-16',
    titulo: 'Optimización de rendimiento + bloqueo solo en edición',
    cambios: [
      { tipo: 'fix', descripcion: 'Optimización de TanStack Query: staleTime 30s + refetchOnWindowFocus false → actualizaciones instantáneas (antes 6-7s)' },
      { tipo: 'fix', descripcion: 'Eliminados window.location.reload() en ejercicios-panel (cerrar/reabrir/eliminar)' },
      { tipo: 'fix', descripcion: 'Bloqueo de obras ahora solo aplica al editar (crear/editar/eliminar objetos), no al visualizar' },
      { tipo: 'fix', descripcion: 'Hooks useCerrarEjercicio, useReabrirEjercicio, useEliminarEjercicio añadidos al viewmodel' },
    ],
  },
  // === v1.9.2 ===
  {
    version: '1.9.2',
    fecha: '2026-08-16',
    titulo: 'Exportación PDF de informes + factor solo pendientes',
    cambios: [
      { tipo: 'feature', descripcion: 'Exportación PDF profesional del Informe de Factor Calculado (con tabla detallada por constructor + total general)' },
      { tipo: 'feature', descripcion: 'Exportación PDF del Informe Comparativo de Objetos (tabla completa con totales)' },
      { tipo: 'feature', descripcion: 'Exportación PDF del Estado de Certificaciones (tabla pivote mensual)' },
      { tipo: 'fix', descripcion: 'Informe Factor Calculado ahora filtra solo certificaciones pendientes de pago (pagada: false)' },
    ],
  },
  // === v1.9.1 ===
  {
    version: '1.9.1',
    fecha: '2026-08-16',
    titulo: 'PRECONS 3: 22 filas + importador multi-página inteligente',
    cambios: [
      { tipo: 'feature', descripcion: 'Modelo actualizado de 19 a 22 filas con etiquetas correctas (Resolución 153/2025 Anexo I)' },
      { tipo: 'feature', descripcion: 'Fila 21: Impuesto s/ventas a aportar ONAT (10% Serv. Const.)' },
      { tipo: 'feature', descripcion: 'Fila 22: Total (valida contra valor contratado del objeto)' },
      { tipo: 'feature', descripcion: 'Importador Excel multi-página: lee todas las hojas y elige la correcta' },
      { tipo: 'feature', descripcion: 'Importador inteligente: detecta filas incluso si el Excel no es idéntico al modelo' },
      { tipo: 'feature', descripcion: 'Respuesta del importador muestra hoja seleccionada + análisis de todas las hojas' },
      { tipo: 'feature', descripcion: 'Validación visual: fila 22 vs valor contratado (verde/rojo)' },
      { tipo: 'fix', descripcion: 'Fila 19 ahora es Impuesto s/ventas a aportar ONAT (% x 18), no el total' },
      { tipo: 'fix', descripcion: 'Reetiquetado correcto de las 22 filas con secciones (gastos directos, indirectos, impuestos, componentes, resumen)' },
    ],
  },
  // === v1.9.0 ===
  {
    version: '1.9.0',
    fecha: '2026-08-16',
    titulo: 'Modelo PRECONS 3 (Resolución 153/2025 Cuba)',
    cambios: [
      { tipo: 'feature', descripcion: 'Modelo PRECONS 3 completo: 19 filas para cálculo de precio de construcción y montaje' },
      { tipo: 'feature', descripcion: 'Importador Excel inteligente: detecta filas por número (Fila 1..19, F1..F19)' },
      { tipo: 'feature', descripcion: 'Edición manual de las 19 filas con separadores de miles' },
      { tipo: 'feature', descripcion: 'Validación: total (fila 19) vs valor contratado del objeto (badge verde/rojo)' },
      { tipo: 'feature', descripcion: 'Soporte para contrato inicial + suplementos 1-4 (selector de tipo)' },
      { tipo: 'feature', descripcion: 'Tabla con subtotales destacados (filas 5, 7, 9, 13) y total (fila 19)' },
      { tipo: 'feature', descripcion: 'Eliminación con confirmación irreversible' },
      { tipo: 'feature', descripcion: 'Tercera pestaña "PRECONS 3" en módulo Control de Presupuestos' },
      { tipo: 'feature', descripcion: 'Selector de obra → objeto → modelo PRECONS 3 vinculado' },
    ],
  },
  // === v1.8.0 ===
  {
    version: '1.8.0',
    fecha: '2026-08-16',
    titulo: 'Panel de Notificaciones con alertas automáticas',
    cambios: [
      { tipo: 'feature', descripcion: 'Sistema de notificaciones con campana en barra superior (badge de no leídas)' },
      { tipo: 'feature', descripcion: 'Alerta automática: contratos sobregirados (pendiente por facturar negativo)' },
      { tipo: 'feature', descripcion: 'Alerta automática: certificaciones pendientes de pago con total' },
      { tipo: 'feature', descripcion: 'Alerta automática: inventario agotado o bajo stock (<20% del total)' },
      { tipo: 'feature', descripcion: 'Alerta automática: obras sin actividad en 30 días' },
      { tipo: 'feature', descripcion: 'Panel desplegable con lista de notificaciones, iconos por tipo y colores' },
      { tipo: 'feature', descripcion: 'Marcar individual o todas como leídas' },
      { tipo: 'feature', descripcion: 'Clic en notificación → navega a la vista relacionada' },
      { tipo: 'feature', descripcion: 'Deduplicación: no crea alertas duplicadas el mismo día' },
      { tipo: 'feature', descripcion: 'Refresco automático cada 1 minuto' },
    ],
  },
  // === v1.7.0 ===
  {
    version: '1.7.0',
    fecha: '2026-08-16',
    titulo: 'Módulo Fotos de Obras — registro fotográfico de avance',
    cambios: [
      { tipo: 'feature', descripcion: 'Módulo Fotos de Obras completo: galería visual con subida a Cloudinary' },
      { tipo: 'feature', descripcion: 'Registro por periodo: Semanal, Mensual o Detallado' },
      { tipo: 'feature', descripcion: 'Galería agrupada por mes con badges de periodo' },
      { tipo: 'feature', descripcion: 'Lightbox con navegación entre fotos + info detallada' },
      { tipo: 'feature', descripcion: 'Drag & drop de imágenes + barra de progreso de subida' },
      { tipo: 'feature', descripcion: 'Filtros por obra y por periodo' },
      { tipo: 'feature', descripcion: 'Edición de descripción y periodo después de subir' },
      { tipo: 'feature', descripcion: 'Eliminación con confirmación irreversible (borra de Cloudinary también)' },
      { tipo: 'feature', descripcion: 'Asociación opcional con objeto de obra específico' },
      { tipo: 'feature', descripcion: 'NIT autocompletado readOnly en formulario de objeto de obra' },
    ],
  },
  // === v1.6.1 ===
  {
    version: '1.6.1',
    fecha: '2026-08-16',
    titulo: 'NIT autocompletado readOnly + indicador visual',
    cambios: [
      { tipo: 'fix', descripcion: 'NIT de constructor y entidad inversionista se autocompleta al seleccionar del dropdown y es readOnly (no editable manualmente)' },
      { tipo: 'fix', descripcion: 'Indicador visual "(autocompletado)" en labels de NIT cuando vienen de la configuración' },
      { tipo: 'fix', descripcion: 'Fondo gris en inputs readOnly para diferenciar de campos editables' },
    ],
  },
  // === v1.6.0 ===
  {
    version: '1.6.0',
    fecha: '2026-08-16',
    titulo: 'Informe de Factor Calculado (solo Dueño) + fixes gráficos',
    cambios: [
      { tipo: 'feature', descripcion: 'Informe de Factor Calculado exclusivo para Dueño con detalle por certificación y constructor' },
      { tipo: 'feature', descripcion: 'Agrupación por constructor con subtotales expandibles' },
      { tipo: 'feature', descripcion: 'Total general destacado con suma de todos los valores calculados' },
      { tipo: 'feature', descripcion: 'Resumen de factores: global + constructores personalizados' },
      { tipo: 'feature', descripcion: 'Indicador de origen del factor (global vs constructor) por certificación' },
      { tipo: 'fix', descripcion: 'PieChart tooltips: nameKey + labelStyle + itemStyle para texto visible' },
      { tipo: 'fix', descripcion: 'Legend con formatter adaptativo al tema (var(--foreground))' },
      { tipo: 'fix', descripcion: 'BarChart Top 10: texto del eje Y ampliado (width 140 + truncado)' },
      { tipo: 'fix', descripcion: 'Botones editar/eliminar en Configuración siempre visibles' },
      { tipo: 'fix', descripcion: 'Factor personalizado de constructor solo visible para Dueño/Admin' },
    ],
  },
  // === v1.5.1 ===
  {
    version: '1.5.1',
    fecha: '2026-08-16',
    titulo: 'Fixes de gráficos + edición de items + factor solo Dueño',
    cambios: [
      { tipo: 'fix', descripcion: 'Botones editar/eliminar en Configuración ahora siempre visibles (no requieren hover)' },
      { tipo: 'fix', descripcion: 'Factor personalizado de constructor solo visible para Dueño/Administrador' },
      { tipo: 'fix', descripcion: 'PieChart "Distribución por estado": tooltip ahora muestra texto correctamente (nameKey + labelStyle + itemStyle)' },
      { tipo: 'fix', descripcion: 'Legend de todos los gráficos con color adaptativo al tema via formatter' },
      { tipo: 'fix', descripcion: 'BarChart "Top 10": texto del eje Y ampliado (width 140 + truncado con …)' },
    ],
  },
  // === v1.5.0 ===
  {
    version: '1.5.0',
    fecha: '2026-08-16',
    titulo: 'Módulo Inventario + fixes de gráficos y UpdateNotifier',
    cambios: [
      { tipo: 'feature', descripcion: 'Módulo Inventario del Almacén con importación Excel inteligente' },
      { tipo: 'feature', descripcion: 'Selección de suministros desde inventario en formulario de vales' },
      { tipo: 'feature', descripcion: 'Descuento automático de inventario al crear vales' },
      { tipo: 'feature', descripcion: 'Factor personalizado por constructor (anula el global)' },
      { tipo: 'feature', descripcion: 'Fase 3 Informes: Estado de Certificaciones (tabla pivote + heatmap)' },
      { tipo: 'feature', descripcion: 'Bloqueo de obras en tiempo real (heartbeat + beforeunload)' },
      { tipo: 'feature', descripcion: 'Indicador de conexión online/offline + bloqueo de escritura' },
      { tipo: 'feature', descripcion: 'Changelog en Configuración + diálogo de actualización con cambios' },
      { tipo: 'fix', descripcion: 'Diálogo de actualización no aparecía (lógica simplificada)' },
      { tipo: 'fix', descripcion: 'Tooltips de gráficos con texto invisible (color: white)' },
      { tipo: 'fix', descripcion: 'Ejes y leyendas de gráficos adaptativos al tema (var(--muted-foreground))' },
      { tipo: 'fix', descripcion: 'Texto cortado en BarChart Top 10 (width ampliado + truncado)' },
      { tipo: 'fix', descripcion: 'Tooltip del PieChart sin texto (formatter con name)' },
      { tipo: 'fix', descripcion: 'Bug "Julio 5" en certificaciones: mes recalculado en backend con UTC' },
      { tipo: 'fix', descripcion: 'Botones de certificaciones siempre visibles (sin hover)' },
      { tipo: 'fix', descripcion: 'Flecha decorativa eliminada de tarjetas de obra' },
    ],
  },
  // === v1.4.0 ===
  {
    version: '1.4.0',
    fecha: '2026-08-15',
    titulo: 'Changelog + ajustes de UI',
    cambios: [
      { tipo: 'feature', descripcion: 'Changelog completo en Configuración con historial de versiones' },
      { tipo: 'feature', descripcion: 'Diálogo de actualización muestra "de versión X a versión Y" con cambios' },
      { tipo: 'fix', descripcion: 'Eliminar flecha decorativa del borde derecho de tarjetas de obra' },
      { tipo: 'fix', descripcion: 'Botones de certificaciones siempre visibles (sin depender de hover)' },
      { tipo: 'fix', descripcion: 'Eliminar flecha "Ver detalle" de tarjetas de objetos (ya son clickeables)' },
    ],
  },
  // === v1.3.0 — Informes ===
  {
    version: '1.3.0',
    fecha: '2026-08-14',
    titulo: 'Módulo Informes + edición de certificaciones',
    cambios: [
      { tipo: 'feature', descripcion: 'Módulo Informes: Ficha de Objeto de Obra con gráficos + PDF' },
      { tipo: 'feature', descripcion: 'Comparativa de Objetos del ejercicio con ranking, top constructores y tabla ordenable' },
      { tipo: 'feature', descripcion: 'Edición de certificaciones en módulo Presupuestos (botón lápiz funcional)' },
      { tipo: 'feature', descripcion: 'Diálogos de eliminación con aviso explícito de irreversibilidad' },
      { tipo: 'fix', descripcion: 'Bug "Julio 5" en certificaciones: mes se recalcula en backend con UTC' },
    ],
  },
  // === v1.2.0 — Splash + landing ===
  {
    version: '1.2.0',
    fecha: '2026-08-13',
    titulo: 'Splash screen + WelcomeScreen + landing actualizado',
    cambios: [
      { tipo: 'feature', descripcion: 'SplashScreen con logo animado al iniciar la app (1.5s)' },
      { tipo: 'feature', descripcion: 'WelcomeScreen post-login con avatar, partículas y año del ejercicio' },
      { tipo: 'feature', descripcion: 'Landing actualizado con features reales (8 módulos activos)' },
      { tipo: 'fix', descripcion: 'Botón X duplicado en formulario de login (PIN)' },
      { tipo: 'fix', descripcion: 'Select dropdown overflow: nombres largos ya no se superponen' },
      { tipo: 'fix', descripcion: 'ENTIDAD_INVERSIONISTA como tipo configurable con NIT' },
      { tipo: 'fix', descripcion: 'Entidad inversionista siempre es Select (no Input libre)' },
    ],
  },
  // === v1.1.0 — Cloudinary + adjuntos ===
  {
    version: '1.1.0',
    fecha: '2026-08-12',
    titulo: 'Escaneos de facturas en Cloudinary + NIT + entidad inversionista',
    cambios: [
      { tipo: 'feature', descripcion: 'Subida de escaneos PDF/imágenes a Cloudinary desde formularios' },
      { tipo: 'feature', descripcion: 'Modo pendiente: subir adjuntos antes de crear el documento' },
      { tipo: 'feature', descripcion: 'Campo NIT para constructores y clientes en Configuración' },
      { tipo: 'feature', descripcion: 'Entidad inversionista (nombre + NIT) en objetos de obra' },
      { tipo: 'feature', descripcion: 'Dropdown de constructores desde configuración con autocompletado de NIT' },
      { tipo: 'feature', descripcion: 'Botón 📎 en listas de facturas para ver/subir adjuntos' },
      { tipo: 'feature', descripcion: 'Certificaciones organizadas por pestañas mensuales (Ene–Dic)' },
      { tipo: 'fix', descripcion: 'Bug "marcar como pagada" redirigía al dashboard — ahora se queda en el módulo' },
      { tipo: 'fix', descripcion: 'Diálogo "presupuesto sobregirado" cuando pendiente es negativo' },
    ],
  },
  // === v1.0.0 — Lanzamiento ===
  {
    version: '1.0.0',
    fecha: '2026-08-10',
    titulo: 'Lanzamiento oficial — ConstrucHub v1.0',
    cambios: [
      { tipo: 'feature', descripcion: 'Módulo Obras y Objetos con aislamiento por ejercicio contable' },
      { tipo: 'feature', descripcion: 'Módulo Almacén: Vales, Ofertas y Facturas Comerciales en cascada' },
      { tipo: 'feature', descripcion: 'Módulo Presupuestos con certificaciones y factor global' },
      { tipo: 'feature', descripcion: 'Módulo Facturas de Servicio (7 categorías)' },
      { tipo: 'feature', descripcion: 'Módulo Configuración con listas desplegables (constructores, clientes, etc.)' },
      { tipo: 'feature', descripcion: 'Módulo Usuarios con roles (Dueño, Administrador, Usuario) y PIN bcrypt' },
      { tipo: 'feature', descripcion: 'Módulo Ejercicios Contables (activar, cerrar, reabrir)' },
      { tipo: 'feature', descripcion: 'Dashboard con gráficos (área, radiales, pie, estado certificaciones)' },
      { tipo: 'feature', descripcion: 'Export PDF de objeto de obra con jsPDF' },
      { tipo: 'feature', descripcion: 'Sistema de bloqueo de obras (30 min) con diálogo informativo' },
      { tipo: 'feature', descripcion: 'Notificación de deploy con UpdateNotifier' },
      { tipo: 'feature', descripcion: 'PWA + dock flotante inferior estilo macOS' },
      { tipo: 'feature', descripcion: 'Tema dual light/dark con glassmorphism y neón' },
      { tipo: 'feature', descripcion: 'Separadores de miles en campos financieros' },
      { tipo: 'feature', descripcion: 'Factor global de certificación configurable' },
    ],
  },
  // === v0.1.0 — Inicial ===
  {
    version: '0.1.0',
    fecha: '2026-08-05',
    titulo: 'Inicialización del proyecto',
    cambios: [
      { tipo: 'feature', descripcion: 'Setup inicial: Next.js 16 + TypeScript + Prisma + Neon PostgreSQL' },
      { tipo: 'feature', descripcion: 'Clean Architecture + MVVM con shadcn/ui y Tailwind' },
      { tipo: 'feature', descripcion: 'Autenticación con JWT + PIN hasheado con bcrypt' },
    ],
  },
]

/**
 * Obtiene la información de una versión específica.
 */
export function obtenerVersion(version: string): VersionInfo | undefined {
  return VERSIONES.find((v) => v.version === version)
}

/**
 * Obtiene todas las versiones entre dos versiones (excluyendo la anterior,
 * incluyendo la nueva). Útil para mostrar "qué cambió desde tu versión".
 */
export function obtenerCambiosEntreVersiones(
  versionAnterior: string,
  versionNueva: string,
): VersionInfo[] {
  const idxAnterior = VERSIONES.findIndex((v) => v.version === versionAnterior)
  const idxNueva = VERSIONES.findIndex((v) => v.version === versionNueva)

  if (idxAnterior === -1 || idxNueva === -1 || idxAnterior >= idxNueva) {
    // Si no encuentra la anterior, devolver solo la nueva
    return idxNueva !== -1 ? [VERSIONES[idxNueva]] : []
  }

  // Devolver las versiones entre (sin incluir) la anterior y (incluyendo) la nueva
  return VERSIONES.slice(idxAnterior + 1, idxNueva + 1)
}
