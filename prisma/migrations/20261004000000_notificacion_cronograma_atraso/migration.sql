-- ===================================================================
-- MIGRACIÓN v1.34.0: notificaciones del cronograma de actividades
-- ===================================================================
-- Nuevo valor del enum TipoNotificacion para las alertas proactivas
-- del cronograma (ruta crítica atrasada, pronóstico fuera del plazo,
-- sin comenzar, avance lento) que llegan a la campana de todo el
-- equipo del ejercicio — generadas por el mismo motor que ve el
-- usuario dentro de cada cronograma (consolidarCronogramas).
--
-- En producción el schema se sincroniza con `prisma db push`
-- (vercel.json); esta migración queda como referencia del cambio
-- (misma convención que las migraciones v1.28.0–v1.31.0).
-- ===================================================================

ALTER TYPE "TipoNotificacion" ADD VALUE 'CRONOGRAMA_ATRASO';
