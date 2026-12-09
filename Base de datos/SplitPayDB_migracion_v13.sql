-- =============================================================
-- Migración v13 para una base SplitPayDB YA EXISTENTE (rama mig4).
-- Para qué es el grupo (roomies, viaje, evento, pareja o amigos).
-- La app lo usa para sugerir pagos fijos, gastos y primeros pasos. NULL = no lo eligieron.
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================
USE SplitPayDB;
GO

IF COL_LENGTH('dbo.Grupos', 'Uso') IS NULL
    ALTER TABLE dbo.Grupos ADD Uso VARCHAR(20) NULL;
GO
