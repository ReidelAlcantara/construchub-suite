-- ===================================================================
-- F-E.3 — FD-9: alertas de exceso del inversionista en el centro de
-- notificaciones de gestión
-- ===================================================================
-- «Las alertas de exceso alimentan el centro de notificaciones con el
-- cron diario existente» (FD-9): nuevo valor del enum TipoNotificacion
-- que emite el generador de alertas (alertas.ts) cuando el control de
-- certificaciones del módulo del inversionista detecta partidas
-- excedidas / al límite (≥90 %) o el concepto 17 «Precio del Servicio»
-- sobregirado contra lo certificado.
--
-- ADD VALUE IF NOT EXISTS es idempotente y viaja bien por migrate
-- deploy en ambas formas (consolidada con esquema construchub y bases
-- nuevas tras el puente de F-D.5(a)); PG ≥ 12 permite el alta dentro
-- de la transacción del deploy.
-- ===================================================================

ALTER TYPE "construchub"."TipoNotificacion" ADD VALUE IF NOT EXISTS 'EXCESO_OBRA';
