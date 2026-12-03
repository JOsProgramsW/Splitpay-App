-- =============================================================
-- Migración v3 para una base SplitPayDB YA EXISTENTE.
-- Agrega: registro de pagos (fecha y nota del pago en cada cuota).
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================
USE SplitPayDB;
GO

IF COL_LENGTH('CuotasIndividuales', 'FechaPago') IS NULL
    ALTER TABLE CuotasIndividuales ADD FechaPago DATETIME NULL;
GO

IF COL_LENGTH('CuotasIndividuales', 'NotaPago') IS NULL
    ALTER TABLE CuotasIndividuales ADD NotaPago NVARCHAR(150) NULL;
GO
