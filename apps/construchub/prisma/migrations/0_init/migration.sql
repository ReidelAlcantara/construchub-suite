-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RolUsuario" AS ENUM ('DUEÑO', 'ADMINISTRADOR', 'USUARIO');

-- CreateEnum
CREATE TYPE "PeriodoFoto" AS ENUM ('SEMANAL', 'MENSUAL', 'DETALLADO');

-- CreateEnum
CREATE TYPE "ResponsabilidadHabitacion" AS ENUM ('CADENA_HOTELERA', 'ENTIDAD_INVERSIONISTA');

-- CreateEnum
CREATE TYPE "TipoRelacionActividad" AS ENUM ('FIN_COMIENZO', 'INICIO_INICIO', 'FIN_FIN', 'COMIENZO_FIN');

-- CreateEnum
CREATE TYPE "OrigenImportacionCronograma" AS ENUM ('EXCEL', 'IMAGEN', 'MANUAL');

-- CreateEnum
CREATE TYPE "EspecialidadCartaLimite" AS ENUM ('ARQUITECTURA', 'ESTRUCTURAL', 'ELECTRICA', 'HIDROSANITARIA', 'CLIMATIZACION', 'VENTILACION', 'COMUNICACIONES', 'GAS', 'URBANISMO', 'ESPECIAL');

-- CreateEnum
CREATE TYPE "TipoMovimiento" AS ENUM ('INGRESO', 'GASTO', 'ASIGNACION', 'AJUSTE');

-- CreateEnum
CREATE TYPE "TipoConfiguracion" AS ENUM ('CONSTRUCTOR', 'CLIENTE', 'ENTIDAD_INVERSIONISTA', 'ELABORADO_POR', 'APROBADO_POR', 'ENTREGADO_A', 'SOLICITADO_POR', 'SERVICIO', 'FACTOR_CERTIFICACION', 'ACTIVIDAD_EJECUCION');

-- CreateEnum
CREATE TYPE "EstadoDocumento" AS ENUM ('BORRADOR', 'EMITIDO', 'APROBADO', 'ANULADO');

-- CreateEnum
CREATE TYPE "TipoAdjunto" AS ENUM ('PDF', 'IMAGEN');

-- CreateEnum
CREATE TYPE "RefAdjunto" AS ENUM ('VALE_SALIDA', 'OFERTA_COMERCIAL', 'FACTURA_COMERCIAL', 'PRESUPUESTO_OBRA', 'CERTIFICACION_OBRA', 'FACTURA_SERVICIO');

-- CreateEnum
CREATE TYPE "TipoModeloPrecons3" AS ENUM ('CONTRATO_INICIAL', 'SUPLEMENTO_1', 'SUPLEMENTO_2', 'SUPLEMENTO_3', 'SUPLEMENTO_4');

-- CreateEnum
CREATE TYPE "CategoriaFacturaServicio" AS ENUM ('ALIMENTACION', 'ALOJAMIENTO', 'TAXICUBA', 'TRANSCARGO', 'EPROB', 'MATERIALES_CONSTRUCCION', 'ESCAMBRAY');

-- CreateEnum
CREATE TYPE "EstadoExpediente" AS ENUM ('ABIERTO', 'EN_REVISION', 'CERRADO');

-- CreateEnum
CREATE TYPE "ResultadoDocumento" AS ENUM ('N_A', 'APROBATORIO', 'NEGATIVO');

-- CreateEnum
CREATE TYPE "TipoDocumentoExpediente" AS ENUM ('CONTRATO', 'SOLICITUD_TRABAJO', 'CERTIFICACION', 'ACTA_INICIO', 'ACTA_INSPECCION', 'ACTA_ENTREGA_RECEPCION', 'PLANO', 'LICENCIA', 'ESPECIFICACION_TECNICA', 'CRONOGRAMA', 'CONTROL_CALIDAD', 'LIBRO_OBRA', 'PRESUPUESTO', 'LIQUIDACION', 'OTRO', 'COMUNICACION_ACEPTACION_OFERTA', 'COMUNICACION_NEGACION_OFERTA', 'DICTAMEN_TECNICO', 'ACTA_TRABAJOS_OCULTOS', 'ACTA_PARALIZACION', 'ACTA_REVISION_CERTIFICACION', 'ACTA_TERMINACION_OBRA', 'ACTA_ENTREGA_EXPLOTADOR');

-- CreateEnum
CREATE TYPE "EstadoOferta" AS ENUM ('EN_EVALUACION', 'ACEPTADA', 'NEGATIVA');

-- CreateEnum
CREATE TYPE "RolRepresentante" AS ENUM ('INVERSIONISTA', 'CONSTRUCTOR');

-- CreateEnum
CREATE TYPE "TipoNotificacion" AS ENUM ('SOBREGIRO', 'PENDIENTE_PAGO', 'SIN_ACTIVIDAD', 'INVENTARIO_BAJO', 'CRONOGRAMA_ATRASO', 'SISTEMA', 'INFO');

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "pinHash" TEXT NOT NULL,
    "rol" "RolUsuario" NOT NULL DEFAULT 'USUARIO',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EjercicioContable" (
    "id" TEXT NOT NULL,
    "anio" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "cerrado" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EjercicioContable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Obra" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "instalacionHotelera" TEXT NOT NULL,
    "cadenaHotelera" TEXT NOT NULL,
    "habitacionesTotales" INTEGER NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "ejercicioId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "ultimaEdicionUsuarioId" TEXT,
    "ultimaEdicionEn" TIMESTAMP(3),

    CONSTRAINT "Obra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FotoObra" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "publicId" TEXT,
    "nombre" TEXT NOT NULL,
    "tamaño" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "descripcion" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "periodo" "PeriodoFoto" NOT NULL DEFAULT 'DETALLADO',
    "obraId" TEXT NOT NULL,
    "objetoObraId" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimaEdicionUsuarioId" TEXT,
    "ultimaEdicionEn" TIMESTAMP(3),

    CONSTRAINT "FotoObra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HabitacionFueraOrden" (
    "id" TEXT NOT NULL,
    "obraId" TEXT NOT NULL,
    "habitacion" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL DEFAULT 1,
    "motivo" TEXT NOT NULL,
    "responsable" "ResponsabilidadHabitacion" NOT NULL,
    "fechaFueraOrden" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recuperadaEn" TIMESTAMP(3),
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "HabitacionFueraOrden_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ObjetoObra" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "constructorContratado" TEXT NOT NULL,
    "numeroContrato" TEXT NOT NULL,
    "constructorNit" TEXT,
    "entidadInversionistaNombre" TEXT,
    "entidadInversionistaNit" TEXT,
    "valorContratoInicial" DECIMAL(14,2),
    "suplemento1" DECIMAL(14,2),
    "suplemento2" DECIMAL(14,2),
    "suplemento3" DECIMAL(14,2),
    "suplemento4" DECIMAL(14,2),
    "obraId" TEXT NOT NULL,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "fechaInicio" TIMESTAMP(3),
    "fechaFin" TIMESTAMP(3),
    "terminada" BOOLEAN NOT NULL DEFAULT false,
    "fechaFinReal" TIMESTAMP(3),
    "parosTecnicos" TEXT,
    "ultimaEdicionUsuarioId" TEXT,
    "ultimaEdicionEn" TIMESTAMP(3),
    "continuidad" BOOLEAN NOT NULL DEFAULT false,
    "pasoAEjercicioAnio" INTEGER,
    "pasadoEn" TIMESTAMP(3),
    "continuidadDeId" TEXT,

    CONSTRAINT "ObjetoObra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActividadCronograma" (
    "id" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "codigo" TEXT,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "fechaInicio" TIMESTAMP(3),
    "fechaFin" TIMESTAMP(3),
    "duracionDias" INTEGER,
    "esHito" BOOLEAN NOT NULL DEFAULT false,
    "progreso" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "fechaInicioReal" TIMESTAMP(3),
    "fechaFinReal" TIMESTAMP(3),
    "terminada" BOOLEAN NOT NULL DEFAULT false,
    "costoPlanificado" DECIMAL(14,2),
    "costoEjecutado" DECIMAL(14,2),
    "responsable" TEXT,
    "ultimaEdicionUsuarioId" TEXT,
    "ultimaEdicionEn" TIMESTAMP(3),
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ActividadCronograma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DependenciaActividad" (
    "id" TEXT NOT NULL,
    "predecesoraId" TEXT NOT NULL,
    "sucesoraId" TEXT NOT NULL,
    "tipo" "TipoRelacionActividad" NOT NULL DEFAULT 'FIN_COMIENZO',
    "lagDias" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DependenciaActividad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportacionCronograma" (
    "id" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "origen" "OrigenImportacionCronograma" NOT NULL,
    "nombreArchivo" TEXT,
    "totalFilas" INTEGER NOT NULL DEFAULT 0,
    "filasImportadas" INTEGER NOT NULL DEFAULT 0,
    "advertencias" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportacionCronograma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LineaBaseCronograma" (
    "id" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL DEFAULT 'Línea base',
    "snapshot" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL DEFAULT 0,
    "plazoInicio" TIMESTAMP(3),
    "plazoFin" TIMESTAMP(3),
    "comentario" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LineaBaseCronograma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CartaLimite" (
    "id" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "especialidad" "EspecialidadCartaLimite" NOT NULL,
    "codigo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "normaReferencia" TEXT NOT NULL DEFAULT 'NC 1134:2012',
    "valorTotal" DECIMAL(14,2),
    "moneda" TEXT NOT NULL DEFAULT 'CUP',
    "fechaEmision" TIMESTAMP(3),
    "elaboradoPor" TEXT,
    "aprobadoPor" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'BORRADOR',
    "observaciones" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CartaLimite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CartaLimiteItem" (
    "id" TEXT NOT NULL,
    "cartaLimiteId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "unidad" TEXT NOT NULL,
    "cantidad" DECIMAL(14,3) NOT NULL,
    "precioUnit" DECIMAL(14,2) NOT NULL,
    "valorTotal" DECIMAL(14,2) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CartaLimiteItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AreaEjecucion" (
    "id" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "padreId" TEXT,
    "nombre" TEXT NOT NULL,
    "tipo" TEXT NOT NULL DEFAULT 'AREA',
    "nivel" INTEGER NOT NULL DEFAULT 0,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "descripcion" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AreaEjecucion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AreaCantidad" (
    "id" TEXT NOT NULL,
    "areaId" TEXT NOT NULL,
    "tipoTrabajo" TEXT NOT NULL,
    "unidad" TEXT NOT NULL,
    "cantidad" DECIMAL(14,3) NOT NULL,
    "especialidad" TEXT,
    "partidaCodigo" TEXT,
    "precioUnit" DECIMAL(14,2),
    "valorTotal" DECIMAL(14,2),
    "observaciones" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AreaCantidad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InformeEjecucionInversion" (
    "id" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "inversionista" TEXT,
    "operador" TEXT,
    "nombreObjeto" TEXT NOT NULL,
    "ejecutor" TEXT,
    "cronogramaInicio" TIMESTAMP(3),
    "cronogramaFin" TIMESTAMP(3),
    "cronogramaModalidad" TEXT NOT NULL DEFAULT 'sabados-habiles',
    "cronogramaDiasTotales" INTEGER,
    "cronogramaDiasTranscurridos" INTEGER,
    "cronogramaPorcientoReal" DOUBLE PRECISION,
    "cronogramaSituacion" TEXT,
    "estadoInversion" TEXT NOT NULL,
    "estadoSuministros" TEXT NOT NULL,
    "afectaciones" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "InformeEjecucionInversion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Movimiento" (
    "id" TEXT NOT NULL,
    "tipo" "TipoMovimiento" NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "concepto" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "ejercicioId" TEXT NOT NULL,
    "obraId" TEXT,
    "objetoObraId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Movimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntentoLogin" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "ip" TEXT NOT NULL DEFAULT 'desconocida',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntentoLogin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sesion" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "ejercicioId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfiguracionItem" (
    "id" TEXT NOT NULL,
    "tipo" "TipoConfiguracion" NOT NULL,
    "nombre" TEXT NOT NULL,
    "nit" TEXT,
    "factor" DECIMAL(5,2),
    "descripcion" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "ejercicioId" TEXT,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfiguracionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdjuntoDocumento" (
    "id" TEXT NOT NULL,
    "tipo" "TipoAdjunto" NOT NULL,
    "refTipo" "RefAdjunto" NOT NULL,
    "refId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "publicId" TEXT,
    "nombre" TEXT NOT NULL,
    "tamaño" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdjuntoDocumento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ValeSalida" (
    "id" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "observaciones" TEXT,
    "clienteId" TEXT,
    "entregadoAId" TEXT,
    "solicitadoPorId" TEXT,
    "elaboradoPorId" TEXT,
    "aprobadoPorId" TEXT,
    "obraId" TEXT NOT NULL,
    "objetoObraId" TEXT,
    "estado" "EstadoDocumento" NOT NULL DEFAULT 'BORRADOR',
    "asociadoAOferta" BOOLEAN NOT NULL DEFAULT false,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ultimaEdicionUsuarioId" TEXT,
    "ultimaEdicionEn" TIMESTAMP(3),

    CONSTRAINT "ValeSalida_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialVale" (
    "id" TEXT NOT NULL,
    "valeId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "um" TEXT NOT NULL,
    "cantidad" DECIMAL(14,2) NOT NULL,
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MaterialVale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OfertaComercial" (
    "id" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "observaciones" TEXT,
    "valeId" TEXT NOT NULL,
    "clienteId" TEXT,
    "elaboradoPorId" TEXT,
    "aprobadoPorId" TEXT,
    "obraId" TEXT NOT NULL,
    "objetoObraId" TEXT,
    "estado" "EstadoDocumento" NOT NULL DEFAULT 'BORRADOR',
    "asociadoAFactura" BOOLEAN NOT NULL DEFAULT false,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfertaComercial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FacturaComercial" (
    "id" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "observaciones" TEXT,
    "ofertaId" TEXT NOT NULL,
    "clienteId" TEXT,
    "elaboradoPorId" TEXT,
    "aprobadoPorId" TEXT,
    "obraId" TEXT NOT NULL,
    "objetoObraId" TEXT,
    "estado" "EstadoDocumento" NOT NULL DEFAULT 'BORRADOR',
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FacturaComercial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventarioItem" (
    "id" TEXT NOT NULL,
    "referencia" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "um" TEXT NOT NULL,
    "cantidad" DECIMAL(14,2) NOT NULL,
    "disponible" DECIMAL(14,2) NOT NULL,
    "costoMN" DECIMAL(14,2) NOT NULL,
    "ejercicioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventarioItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PresupuestoObra" (
    "id" TEXT NOT NULL,
    "observaciones" TEXT,
    "obraId" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "constructorId" TEXT,
    "numeroContrato" TEXT,
    "valorContratoInicial" DECIMAL(14,2),
    "suplemento1" DECIMAL(14,2),
    "suplemento2" DECIMAL(14,2),
    "suplemento3" DECIMAL(14,2),
    "suplemento4" DECIMAL(14,2),
    "elaboradoPorId" TEXT,
    "aprobadoPorId" TEXT,
    "estado" "EstadoDocumento" NOT NULL DEFAULT 'BORRADOR',
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PresupuestoObra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModeloPrecons3" (
    "id" TEXT NOT NULL,
    "tipo" "TipoModeloPrecons3" NOT NULL DEFAULT 'CONTRATO_INICIAL',
    "objetoObraId" TEXT NOT NULL,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "fila1" DECIMAL(14,2),
    "fila2" DECIMAL(14,2),
    "fila3" DECIMAL(14,2),
    "fila4" DECIMAL(14,2),
    "fila5" DECIMAL(14,2),
    "fila6" DECIMAL(14,2),
    "fila7" DECIMAL(14,2),
    "fila8" DECIMAL(14,2),
    "fila9" DECIMAL(14,2),
    "fila10" DECIMAL(14,2),
    "fila11" DECIMAL(14,2),
    "fila12" DECIMAL(14,2),
    "fila13" DECIMAL(14,2),
    "fila14" DECIMAL(14,2),
    "fila15" DECIMAL(14,2),
    "fila16" DECIMAL(14,2),
    "fila17" DECIMAL(14,2),
    "fila18" DECIMAL(14,2),
    "fila19" DECIMAL(14,2),
    "fila20" DECIMAL(14,2),
    "fila21" DECIMAL(14,2),
    "fila22" DECIMAL(14,2),
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModeloPrecons3_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CertificacionObra" (
    "id" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "mes" TEXT NOT NULL,
    "observaciones" TEXT,
    "obraId" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "presupuestoId" TEXT,
    "constructorId" TEXT,
    "numeroContrato" TEXT,
    "numeroFactura" TEXT,
    "valorCertificado" DECIMAL(14,2) NOT NULL,
    "descuentoMateriales" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "factor" DECIMAL(5,2),
    "pagada" BOOLEAN NOT NULL DEFAULT false,
    "fechaPago" TIMESTAMP(3),
    "mesPago" TEXT,
    "ultimaEdicionUsuarioId" TEXT,
    "ultimaEdicionEn" TIMESTAMP(3),
    "elaboradoPorId" TEXT,
    "aprobadoPorId" TEXT,
    "estado" "EstadoDocumento" NOT NULL DEFAULT 'BORRADOR',
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CertificacionObra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FacturaServicio" (
    "id" TEXT NOT NULL,
    "categoria" "CategoriaFacturaServicio" NOT NULL,
    "numeroFactura" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "observaciones" TEXT,
    "servicioId" TEXT,
    "estado" "EstadoDocumento" NOT NULL DEFAULT 'BORRADOR',
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FacturaServicio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpedienteObra" (
    "id" TEXT NOT NULL,
    "objetoObraId" TEXT NOT NULL,
    "estado" "EstadoExpediente" NOT NULL DEFAULT 'ABIERTO',
    "observaciones" TEXT,
    "fechaApertura" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaCierre" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ultimaEdicionUsuarioId" TEXT,
    "ultimaEdicionEn" TIMESTAMP(3),
    "solFechaSolicitud" TIMESTAMP(3),
    "solAlcanceTrabajos" TEXT,
    "solDescripcionObra" TEXT,
    "solFechaRespuesta" TIMESTAMP(3),
    "solAceptada" BOOLEAN,
    "solObservacionesResp" TEXT,
    "solDocUrl" TEXT,
    "solDocNombre" TEXT,
    "solDocPublicId" TEXT,
    "conFechaFirma" TIMESTAMP(3),
    "conValorContrato" DECIMAL(14,2),
    "conPlazoEjecucion" INTEGER,
    "conFechaInicio" TIMESTAMP(3),
    "conFechaFin" TIMESTAMP(3),
    "conDocUrl" TEXT,
    "conDocNombre" TEXT,
    "conDocPublicId" TEXT,

    CONSTRAINT "ExpedienteObra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentoExpediente" (
    "id" TEXT NOT NULL,
    "expedienteId" TEXT NOT NULL,
    "tipo" "TipoDocumentoExpediente" NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "url" TEXT,
    "nombreArchivo" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "resultado" "ResultadoDocumento" NOT NULL DEFAULT 'N_A',
    "numero" TEXT,
    "refCertificacionId" TEXT,

    CONSTRAINT "DocumentoExpediente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SolicitudOferta" (
    "id" TEXT NOT NULL,
    "expedienteId" TEXT NOT NULL,
    "constructorItemId" TEXT,
    "constructorNombre" TEXT NOT NULL,
    "constructorNit" TEXT,
    "fechaSolicitud" TIMESTAMP(3),
    "fechaOferta" TIMESTAMP(3),
    "valorOfertado" DECIMAL(14,2),
    "plazoOfertado" INTEGER,
    "estado" "EstadoOferta" NOT NULL DEFAULT 'EN_EVALUACION',
    "observaciones" TEXT,
    "docUrl" TEXT,
    "docNombre" TEXT,
    "docPublicId" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SolicitudOferta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RepresentanteDesignado" (
    "id" TEXT NOT NULL,
    "expedienteId" TEXT NOT NULL,
    "rol" "RolRepresentante" NOT NULL,
    "entidadItemId" TEXT,
    "entidadNombre" TEXT NOT NULL,
    "representanteNombre" TEXT NOT NULL,
    "cargo" TEXT,
    "fechaDesignacion" TIMESTAMP(3),
    "docUrl" TEXT,
    "docNombre" TEXT,
    "docPublicId" TEXT,
    "observaciones" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RepresentanteDesignado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnotacionLibroObra" (
    "id" TEXT NOT NULL,
    "expedienteId" TEXT NOT NULL,
    "folio" INTEGER NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "descripcion" TEXT NOT NULL,
    "realizadaPorNombre" TEXT NOT NULL,
    "adjuntoUrl" TEXT,
    "adjuntoNombre" TEXT,
    "ejercicioId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnotacionLibroObra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BloqueoObra" (
    "id" TEXT NOT NULL,
    "obraId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "usuarioNombre" TEXT NOT NULL,
    "fechaBloqueo" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fechaExpiracion" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BloqueoObra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppVersion" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "deployAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "commit" TEXT,

    CONSTRAINT "AppVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notificacion" (
    "id" TEXT NOT NULL,
    "tipo" "TipoNotificacion" NOT NULL,
    "titulo" TEXT NOT NULL,
    "mensaje" TEXT NOT NULL,
    "leida" BOOLEAN NOT NULL DEFAULT false,
    "link" TEXT,
    "refId" TEXT,
    "ejercicioId" TEXT,
    "usuarioId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificacionLeida" (
    "id" TEXT NOT NULL,
    "notificacionId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "leidaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificacionLeida_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_nombre_key" ON "Usuario"("nombre");

-- CreateIndex
CREATE INDEX "Usuario_rol_idx" ON "Usuario"("rol");

-- CreateIndex
CREATE INDEX "Usuario_activo_idx" ON "Usuario"("activo");

-- CreateIndex
CREATE UNIQUE INDEX "EjercicioContable_anio_key" ON "EjercicioContable"("anio");

-- CreateIndex
CREATE INDEX "EjercicioContable_activo_idx" ON "EjercicioContable"("activo");

-- CreateIndex
CREATE INDEX "Obra_usuarioId_idx" ON "Obra"("usuarioId");

-- CreateIndex
CREATE INDEX "Obra_ejercicioId_idx" ON "Obra"("ejercicioId");

-- CreateIndex
CREATE INDEX "Obra_cadenaHotelera_idx" ON "Obra"("cadenaHotelera");

-- CreateIndex
CREATE INDEX "Obra_instalacionHotelera_idx" ON "Obra"("instalacionHotelera");

-- CreateIndex
CREATE INDEX "FotoObra_ejercicioId_idx" ON "FotoObra"("ejercicioId");

-- CreateIndex
CREATE INDEX "FotoObra_obraId_idx" ON "FotoObra"("obraId");

-- CreateIndex
CREATE INDEX "FotoObra_objetoObraId_idx" ON "FotoObra"("objetoObraId");

-- CreateIndex
CREATE INDEX "FotoObra_periodo_ejercicioId_idx" ON "FotoObra"("periodo", "ejercicioId");

-- CreateIndex
CREATE INDEX "FotoObra_fecha_idx" ON "FotoObra"("fecha");

-- CreateIndex
CREATE INDEX "FotoObra_ultimaEdicionUsuarioId_idx" ON "FotoObra"("ultimaEdicionUsuarioId");

-- CreateIndex
CREATE INDEX "HabitacionFueraOrden_obraId_idx" ON "HabitacionFueraOrden"("obraId");

-- CreateIndex
CREATE INDEX "HabitacionFueraOrden_obraId_recuperadaEn_idx" ON "HabitacionFueraOrden"("obraId", "recuperadaEn");

-- CreateIndex
CREATE INDEX "HabitacionFueraOrden_responsable_recuperadaEn_idx" ON "HabitacionFueraOrden"("responsable", "recuperadaEn");

-- CreateIndex
CREATE INDEX "ObjetoObra_obraId_idx" ON "ObjetoObra"("obraId");

-- CreateIndex
CREATE INDEX "ObjetoObra_ejercicioId_idx" ON "ObjetoObra"("ejercicioId");

-- CreateIndex
CREATE INDEX "ObjetoObra_usuarioId_idx" ON "ObjetoObra"("usuarioId");

-- CreateIndex
CREATE INDEX "ObjetoObra_obraId_ejercicioId_idx" ON "ObjetoObra"("obraId", "ejercicioId");

-- CreateIndex
CREATE INDEX "ObjetoObra_ejercicioId_usuarioId_idx" ON "ObjetoObra"("ejercicioId", "usuarioId");

-- CreateIndex
CREATE INDEX "ActividadCronograma_objetoObraId_idx" ON "ActividadCronograma"("objetoObraId");

-- CreateIndex
CREATE INDEX "ActividadCronograma_ejercicioId_idx" ON "ActividadCronograma"("ejercicioId");

-- CreateIndex
CREATE INDEX "ActividadCronograma_usuarioId_idx" ON "ActividadCronograma"("usuarioId");

-- CreateIndex
CREATE INDEX "ActividadCronograma_objetoObraId_orden_idx" ON "ActividadCronograma"("objetoObraId", "orden");

-- CreateIndex
CREATE INDEX "ActividadCronograma_fechaInicio_idx" ON "ActividadCronograma"("fechaInicio");

-- CreateIndex
CREATE INDEX "ActividadCronograma_fechaFin_idx" ON "ActividadCronograma"("fechaFin");

-- CreateIndex
CREATE INDEX "ActividadCronograma_ejercicioId_deletedAt_idx" ON "ActividadCronograma"("ejercicioId", "deletedAt");

-- CreateIndex
CREATE INDEX "ActividadCronograma_ultimaEdicionUsuarioId_idx" ON "ActividadCronograma"("ultimaEdicionUsuarioId");

-- CreateIndex
CREATE INDEX "DependenciaActividad_predecesoraId_idx" ON "DependenciaActividad"("predecesoraId");

-- CreateIndex
CREATE INDEX "DependenciaActividad_sucesoraId_idx" ON "DependenciaActividad"("sucesoraId");

-- CreateIndex
CREATE UNIQUE INDEX "DependenciaActividad_predecesoraId_sucesoraId_key" ON "DependenciaActividad"("predecesoraId", "sucesoraId");

-- CreateIndex
CREATE INDEX "ImportacionCronograma_objetoObraId_idx" ON "ImportacionCronograma"("objetoObraId");

-- CreateIndex
CREATE INDEX "ImportacionCronograma_ejercicioId_idx" ON "ImportacionCronograma"("ejercicioId");

-- CreateIndex
CREATE INDEX "ImportacionCronograma_createdAt_idx" ON "ImportacionCronograma"("createdAt");

-- CreateIndex
CREATE INDEX "LineaBaseCronograma_objetoObraId_idx" ON "LineaBaseCronograma"("objetoObraId");

-- CreateIndex
CREATE INDEX "LineaBaseCronograma_objetoObraId_createdAt_idx" ON "LineaBaseCronograma"("objetoObraId", "createdAt");

-- CreateIndex
CREATE INDEX "CartaLimite_objetoObraId_idx" ON "CartaLimite"("objetoObraId");

-- CreateIndex
CREATE INDEX "CartaLimite_ejercicioId_idx" ON "CartaLimite"("ejercicioId");

-- CreateIndex
CREATE INDEX "CartaLimite_especialidad_idx" ON "CartaLimite"("especialidad");

-- CreateIndex
CREATE UNIQUE INDEX "CartaLimite_objetoObraId_especialidad_key" ON "CartaLimite"("objetoObraId", "especialidad");

-- CreateIndex
CREATE INDEX "CartaLimiteItem_cartaLimiteId_idx" ON "CartaLimiteItem"("cartaLimiteId");

-- CreateIndex
CREATE INDEX "CartaLimiteItem_codigo_idx" ON "CartaLimiteItem"("codigo");

-- CreateIndex
CREATE INDEX "AreaEjecucion_objetoObraId_idx" ON "AreaEjecucion"("objetoObraId");

-- CreateIndex
CREATE INDEX "AreaEjecucion_padreId_idx" ON "AreaEjecucion"("padreId");

-- CreateIndex
CREATE INDEX "AreaEjecucion_ejercicioId_idx" ON "AreaEjecucion"("ejercicioId");

-- CreateIndex
CREATE INDEX "AreaCantidad_areaId_idx" ON "AreaCantidad"("areaId");

-- CreateIndex
CREATE INDEX "AreaCantidad_tipoTrabajo_idx" ON "AreaCantidad"("tipoTrabajo");

-- CreateIndex
CREATE INDEX "AreaCantidad_especialidad_idx" ON "AreaCantidad"("especialidad");

-- CreateIndex
CREATE INDEX "InformeEjecucionInversion_objetoObraId_idx" ON "InformeEjecucionInversion"("objetoObraId");

-- CreateIndex
CREATE INDEX "InformeEjecucionInversion_ejercicioId_idx" ON "InformeEjecucionInversion"("ejercicioId");

-- CreateIndex
CREATE INDEX "InformeEjecucionInversion_usuarioId_idx" ON "InformeEjecucionInversion"("usuarioId");

-- CreateIndex
CREATE INDEX "InformeEjecucionInversion_objetoObraId_fecha_idx" ON "InformeEjecucionInversion"("objetoObraId", "fecha");

-- CreateIndex
CREATE INDEX "InformeEjecucionInversion_ejercicioId_usuarioId_idx" ON "InformeEjecucionInversion"("ejercicioId", "usuarioId");

-- CreateIndex
CREATE INDEX "Movimiento_usuarioId_idx" ON "Movimiento"("usuarioId");

-- CreateIndex
CREATE INDEX "Movimiento_ejercicioId_idx" ON "Movimiento"("ejercicioId");

-- CreateIndex
CREATE INDEX "Movimiento_obraId_idx" ON "Movimiento"("obraId");

-- CreateIndex
CREATE INDEX "Movimiento_objetoObraId_idx" ON "Movimiento"("objetoObraId");

-- CreateIndex
CREATE INDEX "Movimiento_usuarioId_ejercicioId_idx" ON "Movimiento"("usuarioId", "ejercicioId");

-- CreateIndex
CREATE INDEX "Movimiento_ejercicioId_tipo_idx" ON "Movimiento"("ejercicioId", "tipo");

-- CreateIndex
CREATE INDEX "IntentoLogin_usuarioId_createdAt_idx" ON "IntentoLogin"("usuarioId", "createdAt");

-- CreateIndex
CREATE INDEX "IntentoLogin_ip_createdAt_idx" ON "IntentoLogin"("ip", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Sesion_token_key" ON "Sesion"("token");

-- CreateIndex
CREATE INDEX "Sesion_usuarioId_idx" ON "Sesion"("usuarioId");

-- CreateIndex
CREATE INDEX "Sesion_expiresAt_idx" ON "Sesion"("expiresAt");

-- CreateIndex
CREATE INDEX "ConfiguracionItem_tipo_idx" ON "ConfiguracionItem"("tipo");

-- CreateIndex
CREATE INDEX "ConfiguracionItem_ejercicioId_idx" ON "ConfiguracionItem"("ejercicioId");

-- CreateIndex
CREATE INDEX "ConfiguracionItem_activo_idx" ON "ConfiguracionItem"("activo");

-- CreateIndex
CREATE UNIQUE INDEX "ConfiguracionItem_tipo_nombre_key" ON "ConfiguracionItem"("tipo", "nombre");

-- CreateIndex
CREATE INDEX "AdjuntoDocumento_refTipo_refId_idx" ON "AdjuntoDocumento"("refTipo", "refId");

-- CreateIndex
CREATE INDEX "AdjuntoDocumento_usuarioId_idx" ON "AdjuntoDocumento"("usuarioId");

-- CreateIndex
CREATE INDEX "AdjuntoDocumento_createdAt_idx" ON "AdjuntoDocumento"("createdAt");

-- CreateIndex
CREATE INDEX "ValeSalida_ejercicioId_idx" ON "ValeSalida"("ejercicioId");

-- CreateIndex
CREATE INDEX "ValeSalida_obraId_idx" ON "ValeSalida"("obraId");

-- CreateIndex
CREATE INDEX "ValeSalida_objetoObraId_idx" ON "ValeSalida"("objetoObraId");

-- CreateIndex
CREATE INDEX "ValeSalida_estado_ejercicioId_idx" ON "ValeSalida"("estado", "ejercicioId");

-- CreateIndex
CREATE INDEX "ValeSalida_asociadoAOferta_ejercicioId_idx" ON "ValeSalida"("asociadoAOferta", "ejercicioId");

-- CreateIndex
CREATE INDEX "ValeSalida_ultimaEdicionUsuarioId_idx" ON "ValeSalida"("ultimaEdicionUsuarioId");

-- CreateIndex
CREATE INDEX "MaterialVale_valeId_idx" ON "MaterialVale"("valeId");

-- CreateIndex
CREATE INDEX "MaterialVale_codigo_idx" ON "MaterialVale"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "OfertaComercial_valeId_key" ON "OfertaComercial"("valeId");

-- CreateIndex
CREATE INDEX "OfertaComercial_ejercicioId_idx" ON "OfertaComercial"("ejercicioId");

-- CreateIndex
CREATE INDEX "OfertaComercial_obraId_idx" ON "OfertaComercial"("obraId");

-- CreateIndex
CREATE INDEX "OfertaComercial_objetoObraId_idx" ON "OfertaComercial"("objetoObraId");

-- CreateIndex
CREATE INDEX "OfertaComercial_estado_ejercicioId_idx" ON "OfertaComercial"("estado", "ejercicioId");

-- CreateIndex
CREATE INDEX "OfertaComercial_asociadoAFactura_ejercicioId_idx" ON "OfertaComercial"("asociadoAFactura", "ejercicioId");

-- CreateIndex
CREATE UNIQUE INDEX "FacturaComercial_ofertaId_key" ON "FacturaComercial"("ofertaId");

-- CreateIndex
CREATE INDEX "FacturaComercial_ejercicioId_idx" ON "FacturaComercial"("ejercicioId");

-- CreateIndex
CREATE INDEX "FacturaComercial_obraId_idx" ON "FacturaComercial"("obraId");

-- CreateIndex
CREATE INDEX "FacturaComercial_objetoObraId_idx" ON "FacturaComercial"("objetoObraId");

-- CreateIndex
CREATE INDEX "FacturaComercial_estado_ejercicioId_idx" ON "FacturaComercial"("estado", "ejercicioId");

-- CreateIndex
CREATE INDEX "InventarioItem_ejercicioId_idx" ON "InventarioItem"("ejercicioId");

-- CreateIndex
CREATE INDEX "InventarioItem_referencia_idx" ON "InventarioItem"("referencia");

-- CreateIndex
CREATE INDEX "InventarioItem_descripcion_idx" ON "InventarioItem"("descripcion");

-- CreateIndex
CREATE UNIQUE INDEX "InventarioItem_referencia_ejercicioId_key" ON "InventarioItem"("referencia", "ejercicioId");

-- CreateIndex
CREATE INDEX "PresupuestoObra_ejercicioId_idx" ON "PresupuestoObra"("ejercicioId");

-- CreateIndex
CREATE INDEX "PresupuestoObra_obraId_idx" ON "PresupuestoObra"("obraId");

-- CreateIndex
CREATE INDEX "PresupuestoObra_objetoObraId_idx" ON "PresupuestoObra"("objetoObraId");

-- CreateIndex
CREATE INDEX "PresupuestoObra_estado_ejercicioId_idx" ON "PresupuestoObra"("estado", "ejercicioId");

-- CreateIndex
CREATE INDEX "ModeloPrecons3_ejercicioId_idx" ON "ModeloPrecons3"("ejercicioId");

-- CreateIndex
CREATE INDEX "ModeloPrecons3_objetoObraId_idx" ON "ModeloPrecons3"("objetoObraId");

-- CreateIndex
CREATE UNIQUE INDEX "ModeloPrecons3_objetoObraId_tipo_key" ON "ModeloPrecons3"("objetoObraId", "tipo");

-- CreateIndex
CREATE INDEX "CertificacionObra_ejercicioId_idx" ON "CertificacionObra"("ejercicioId");

-- CreateIndex
CREATE INDEX "CertificacionObra_obraId_idx" ON "CertificacionObra"("obraId");

-- CreateIndex
CREATE INDEX "CertificacionObra_objetoObraId_idx" ON "CertificacionObra"("objetoObraId");

-- CreateIndex
CREATE INDEX "CertificacionObra_presupuestoId_idx" ON "CertificacionObra"("presupuestoId");

-- CreateIndex
CREATE INDEX "CertificacionObra_estado_ejercicioId_idx" ON "CertificacionObra"("estado", "ejercicioId");

-- CreateIndex
CREATE INDEX "CertificacionObra_objetoObraId_ejercicioId_estado_idx" ON "CertificacionObra"("objetoObraId", "ejercicioId", "estado");

-- CreateIndex
CREATE INDEX "CertificacionObra_fecha_ejercicioId_idx" ON "CertificacionObra"("fecha", "ejercicioId");

-- CreateIndex
CREATE INDEX "CertificacionObra_pagada_ejercicioId_idx" ON "CertificacionObra"("pagada", "ejercicioId");

-- CreateIndex
CREATE INDEX "CertificacionObra_fechaPago_ejercicioId_idx" ON "CertificacionObra"("fechaPago", "ejercicioId");

-- CreateIndex
CREATE INDEX "FacturaServicio_categoria_ejercicioId_idx" ON "FacturaServicio"("categoria", "ejercicioId");

-- CreateIndex
CREATE INDEX "FacturaServicio_ejercicioId_idx" ON "FacturaServicio"("ejercicioId");

-- CreateIndex
CREATE INDEX "FacturaServicio_fecha_idx" ON "FacturaServicio"("fecha");

-- CreateIndex
CREATE INDEX "FacturaServicio_estado_ejercicioId_idx" ON "FacturaServicio"("estado", "ejercicioId");

-- CreateIndex
CREATE UNIQUE INDEX "FacturaServicio_categoria_numeroFactura_ejercicioId_key" ON "FacturaServicio"("categoria", "numeroFactura", "ejercicioId");

-- CreateIndex
CREATE UNIQUE INDEX "ExpedienteObra_objetoObraId_key" ON "ExpedienteObra"("objetoObraId");

-- CreateIndex
CREATE INDEX "ExpedienteObra_estado_idx" ON "ExpedienteObra"("estado");

-- CreateIndex
CREATE INDEX "DocumentoExpediente_expedienteId_idx" ON "DocumentoExpediente"("expedienteId");

-- CreateIndex
CREATE INDEX "DocumentoExpediente_tipo_expedienteId_idx" ON "DocumentoExpediente"("tipo", "expedienteId");

-- CreateIndex
CREATE INDEX "DocumentoExpediente_ejercicioId_idx" ON "DocumentoExpediente"("ejercicioId");

-- CreateIndex
CREATE INDEX "DocumentoExpediente_refCertificacionId_idx" ON "DocumentoExpediente"("refCertificacionId");

-- CreateIndex
CREATE INDEX "SolicitudOferta_expedienteId_idx" ON "SolicitudOferta"("expedienteId");

-- CreateIndex
CREATE INDEX "SolicitudOferta_ejercicioId_idx" ON "SolicitudOferta"("ejercicioId");

-- CreateIndex
CREATE INDEX "SolicitudOferta_estado_expedienteId_idx" ON "SolicitudOferta"("estado", "expedienteId");

-- CreateIndex
CREATE INDEX "RepresentanteDesignado_expedienteId_idx" ON "RepresentanteDesignado"("expedienteId");

-- CreateIndex
CREATE INDEX "RepresentanteDesignado_ejercicioId_idx" ON "RepresentanteDesignado"("ejercicioId");

-- CreateIndex
CREATE INDEX "RepresentanteDesignado_rol_expedienteId_idx" ON "RepresentanteDesignado"("rol", "expedienteId");

-- CreateIndex
CREATE INDEX "AnotacionLibroObra_expedienteId_idx" ON "AnotacionLibroObra"("expedienteId");

-- CreateIndex
CREATE INDEX "AnotacionLibroObra_ejercicioId_idx" ON "AnotacionLibroObra"("ejercicioId");

-- CreateIndex
CREATE UNIQUE INDEX "AnotacionLibroObra_expedienteId_folio_key" ON "AnotacionLibroObra"("expedienteId", "folio");

-- CreateIndex
CREATE INDEX "BloqueoObra_obraId_idx" ON "BloqueoObra"("obraId");

-- CreateIndex
CREATE INDEX "BloqueoObra_fechaExpiracion_idx" ON "BloqueoObra"("fechaExpiracion");

-- CreateIndex
CREATE UNIQUE INDEX "BloqueoObra_obraId_key" ON "BloqueoObra"("obraId");

-- CreateIndex
CREATE UNIQUE INDEX "AppVersion_version_key" ON "AppVersion"("version");

-- CreateIndex
CREATE INDEX "Notificacion_usuarioId_leida_idx" ON "Notificacion"("usuarioId", "leida");

-- CreateIndex
CREATE INDEX "Notificacion_ejercicioId_leida_idx" ON "Notificacion"("ejercicioId", "leida");

-- CreateIndex
CREATE INDEX "Notificacion_ejercicioId_idx" ON "Notificacion"("ejercicioId");

-- CreateIndex
CREATE INDEX "Notificacion_tipo_idx" ON "Notificacion"("tipo");

-- CreateIndex
CREATE INDEX "Notificacion_createdAt_idx" ON "Notificacion"("createdAt");

-- CreateIndex
CREATE INDEX "NotificacionLeida_usuarioId_idx" ON "NotificacionLeida"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "NotificacionLeida_notificacionId_usuarioId_key" ON "NotificacionLeida"("notificacionId", "usuarioId");

-- AddForeignKey
ALTER TABLE "Obra" ADD CONSTRAINT "Obra_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Obra" ADD CONSTRAINT "Obra_ultimaEdicionUsuarioId_fkey" FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Obra" ADD CONSTRAINT "Obra_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FotoObra" ADD CONSTRAINT "FotoObra_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FotoObra" ADD CONSTRAINT "FotoObra_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FotoObra" ADD CONSTRAINT "FotoObra_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FotoObra" ADD CONSTRAINT "FotoObra_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FotoObra" ADD CONSTRAINT "FotoObra_ultimaEdicionUsuarioId_fkey" FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HabitacionFueraOrden" ADD CONSTRAINT "HabitacionFueraOrden_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HabitacionFueraOrden" ADD CONSTRAINT "HabitacionFueraOrden_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ObjetoObra" ADD CONSTRAINT "ObjetoObra_continuidadDeId_fkey" FOREIGN KEY ("continuidadDeId") REFERENCES "ObjetoObra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ObjetoObra" ADD CONSTRAINT "ObjetoObra_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ObjetoObra" ADD CONSTRAINT "ObjetoObra_ultimaEdicionUsuarioId_fkey" FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ObjetoObra" ADD CONSTRAINT "ObjetoObra_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ObjetoObra" ADD CONSTRAINT "ObjetoObra_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActividadCronograma" ADD CONSTRAINT "ActividadCronograma_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActividadCronograma" ADD CONSTRAINT "ActividadCronograma_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActividadCronograma" ADD CONSTRAINT "ActividadCronograma_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActividadCronograma" ADD CONSTRAINT "ActividadCronograma_ultimaEdicionUsuarioId_fkey" FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DependenciaActividad" ADD CONSTRAINT "DependenciaActividad_predecesoraId_fkey" FOREIGN KEY ("predecesoraId") REFERENCES "ActividadCronograma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DependenciaActividad" ADD CONSTRAINT "DependenciaActividad_sucesoraId_fkey" FOREIGN KEY ("sucesoraId") REFERENCES "ActividadCronograma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportacionCronograma" ADD CONSTRAINT "ImportacionCronograma_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportacionCronograma" ADD CONSTRAINT "ImportacionCronograma_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportacionCronograma" ADD CONSTRAINT "ImportacionCronograma_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineaBaseCronograma" ADD CONSTRAINT "LineaBaseCronograma_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineaBaseCronograma" ADD CONSTRAINT "LineaBaseCronograma_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LineaBaseCronograma" ADD CONSTRAINT "LineaBaseCronograma_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartaLimite" ADD CONSTRAINT "CartaLimite_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartaLimite" ADD CONSTRAINT "CartaLimite_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartaLimite" ADD CONSTRAINT "CartaLimite_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartaLimiteItem" ADD CONSTRAINT "CartaLimiteItem_cartaLimiteId_fkey" FOREIGN KEY ("cartaLimiteId") REFERENCES "CartaLimite"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AreaEjecucion" ADD CONSTRAINT "AreaEjecucion_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AreaEjecucion" ADD CONSTRAINT "AreaEjecucion_padreId_fkey" FOREIGN KEY ("padreId") REFERENCES "AreaEjecucion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AreaEjecucion" ADD CONSTRAINT "AreaEjecucion_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AreaEjecucion" ADD CONSTRAINT "AreaEjecucion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AreaCantidad" ADD CONSTRAINT "AreaCantidad_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "AreaEjecucion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InformeEjecucionInversion" ADD CONSTRAINT "InformeEjecucionInversion_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InformeEjecucionInversion" ADD CONSTRAINT "InformeEjecucionInversion_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InformeEjecucionInversion" ADD CONSTRAINT "InformeEjecucionInversion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Movimiento" ADD CONSTRAINT "Movimiento_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sesion" ADD CONSTRAINT "Sesion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfiguracionItem" ADD CONSTRAINT "ConfiguracionItem_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConfiguracionItem" ADD CONSTRAINT "ConfiguracionItem_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdjuntoDocumento" ADD CONSTRAINT "AdjuntoDocumento_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValeSalida" ADD CONSTRAINT "ValeSalida_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValeSalida" ADD CONSTRAINT "ValeSalida_entregadoAId_fkey" FOREIGN KEY ("entregadoAId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValeSalida" ADD CONSTRAINT "ValeSalida_solicitadoPorId_fkey" FOREIGN KEY ("solicitadoPorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValeSalida" ADD CONSTRAINT "ValeSalida_elaboradoPorId_fkey" FOREIGN KEY ("elaboradoPorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValeSalida" ADD CONSTRAINT "ValeSalida_aprobadoPorId_fkey" FOREIGN KEY ("aprobadoPorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValeSalida" ADD CONSTRAINT "ValeSalida_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValeSalida" ADD CONSTRAINT "ValeSalida_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValeSalida" ADD CONSTRAINT "ValeSalida_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValeSalida" ADD CONSTRAINT "ValeSalida_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ValeSalida" ADD CONSTRAINT "ValeSalida_ultimaEdicionUsuarioId_fkey" FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialVale" ADD CONSTRAINT "MaterialVale_valeId_fkey" FOREIGN KEY ("valeId") REFERENCES "ValeSalida"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfertaComercial" ADD CONSTRAINT "OfertaComercial_valeId_fkey" FOREIGN KEY ("valeId") REFERENCES "ValeSalida"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfertaComercial" ADD CONSTRAINT "OfertaComercial_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfertaComercial" ADD CONSTRAINT "OfertaComercial_elaboradoPorId_fkey" FOREIGN KEY ("elaboradoPorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfertaComercial" ADD CONSTRAINT "OfertaComercial_aprobadoPorId_fkey" FOREIGN KEY ("aprobadoPorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfertaComercial" ADD CONSTRAINT "OfertaComercial_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfertaComercial" ADD CONSTRAINT "OfertaComercial_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfertaComercial" ADD CONSTRAINT "OfertaComercial_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfertaComercial" ADD CONSTRAINT "OfertaComercial_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaComercial" ADD CONSTRAINT "FacturaComercial_ofertaId_fkey" FOREIGN KEY ("ofertaId") REFERENCES "OfertaComercial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaComercial" ADD CONSTRAINT "FacturaComercial_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaComercial" ADD CONSTRAINT "FacturaComercial_elaboradoPorId_fkey" FOREIGN KEY ("elaboradoPorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaComercial" ADD CONSTRAINT "FacturaComercial_aprobadoPorId_fkey" FOREIGN KEY ("aprobadoPorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaComercial" ADD CONSTRAINT "FacturaComercial_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaComercial" ADD CONSTRAINT "FacturaComercial_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaComercial" ADD CONSTRAINT "FacturaComercial_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaComercial" ADD CONSTRAINT "FacturaComercial_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventarioItem" ADD CONSTRAINT "InventarioItem_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresupuestoObra" ADD CONSTRAINT "PresupuestoObra_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresupuestoObra" ADD CONSTRAINT "PresupuestoObra_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresupuestoObra" ADD CONSTRAINT "PresupuestoObra_constructorId_fkey" FOREIGN KEY ("constructorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresupuestoObra" ADD CONSTRAINT "PresupuestoObra_elaboradoPorId_fkey" FOREIGN KEY ("elaboradoPorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresupuestoObra" ADD CONSTRAINT "PresupuestoObra_aprobadoPorId_fkey" FOREIGN KEY ("aprobadoPorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresupuestoObra" ADD CONSTRAINT "PresupuestoObra_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresupuestoObra" ADD CONSTRAINT "PresupuestoObra_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModeloPrecons3" ADD CONSTRAINT "ModeloPrecons3_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModeloPrecons3" ADD CONSTRAINT "ModeloPrecons3_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModeloPrecons3" ADD CONSTRAINT "ModeloPrecons3_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificacionObra" ADD CONSTRAINT "CertificacionObra_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificacionObra" ADD CONSTRAINT "CertificacionObra_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificacionObra" ADD CONSTRAINT "CertificacionObra_presupuestoId_fkey" FOREIGN KEY ("presupuestoId") REFERENCES "PresupuestoObra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificacionObra" ADD CONSTRAINT "CertificacionObra_constructorId_fkey" FOREIGN KEY ("constructorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificacionObra" ADD CONSTRAINT "CertificacionObra_elaboradoPorId_fkey" FOREIGN KEY ("elaboradoPorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificacionObra" ADD CONSTRAINT "CertificacionObra_aprobadoPorId_fkey" FOREIGN KEY ("aprobadoPorId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificacionObra" ADD CONSTRAINT "CertificacionObra_ultimaEdicionUsuarioId_fkey" FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificacionObra" ADD CONSTRAINT "CertificacionObra_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificacionObra" ADD CONSTRAINT "CertificacionObra_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaServicio" ADD CONSTRAINT "FacturaServicio_servicioId_fkey" FOREIGN KEY ("servicioId") REFERENCES "ConfiguracionItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaServicio" ADD CONSTRAINT "FacturaServicio_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaServicio" ADD CONSTRAINT "FacturaServicio_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpedienteObra" ADD CONSTRAINT "ExpedienteObra_objetoObraId_fkey" FOREIGN KEY ("objetoObraId") REFERENCES "ObjetoObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpedienteObra" ADD CONSTRAINT "ExpedienteObra_ultimaEdicionUsuarioId_fkey" FOREIGN KEY ("ultimaEdicionUsuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoExpediente" ADD CONSTRAINT "DocumentoExpediente_expedienteId_fkey" FOREIGN KEY ("expedienteId") REFERENCES "ExpedienteObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoExpediente" ADD CONSTRAINT "DocumentoExpediente_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoExpediente" ADD CONSTRAINT "DocumentoExpediente_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentoExpediente" ADD CONSTRAINT "DocumentoExpediente_refCertificacionId_fkey" FOREIGN KEY ("refCertificacionId") REFERENCES "CertificacionObra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudOferta" ADD CONSTRAINT "SolicitudOferta_expedienteId_fkey" FOREIGN KEY ("expedienteId") REFERENCES "ExpedienteObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudOferta" ADD CONSTRAINT "SolicitudOferta_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolicitudOferta" ADD CONSTRAINT "SolicitudOferta_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepresentanteDesignado" ADD CONSTRAINT "RepresentanteDesignado_expedienteId_fkey" FOREIGN KEY ("expedienteId") REFERENCES "ExpedienteObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepresentanteDesignado" ADD CONSTRAINT "RepresentanteDesignado_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepresentanteDesignado" ADD CONSTRAINT "RepresentanteDesignado_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnotacionLibroObra" ADD CONSTRAINT "AnotacionLibroObra_expedienteId_fkey" FOREIGN KEY ("expedienteId") REFERENCES "ExpedienteObra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnotacionLibroObra" ADD CONSTRAINT "AnotacionLibroObra_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnotacionLibroObra" ADD CONSTRAINT "AnotacionLibroObra_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BloqueoObra" ADD CONSTRAINT "BloqueoObra_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BloqueoObra" ADD CONSTRAINT "BloqueoObra_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_ejercicioId_fkey" FOREIGN KEY ("ejercicioId") REFERENCES "EjercicioContable"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificacionLeida" ADD CONSTRAINT "NotificacionLeida_notificacionId_fkey" FOREIGN KEY ("notificacionId") REFERENCES "Notificacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificacionLeida" ADD CONSTRAINT "NotificacionLeida_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

