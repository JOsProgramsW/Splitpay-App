-- =============================================================
-- Migración v6 para una base SplitPayDB YA EXISTENTE (rama mig2).
-- 1) Comprobante de pago opcional: foto guardada como texto (data URL de una imagen reducida).
-- 2) Usar la app sin grupo: "Mis gastos" es un grupo de una sola persona (Grupos.EsPersonal = 1).
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================
USE SplitPayDB;
GO

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('CuotasIndividuales') AND name = 'Comprobante')
    ALTER TABLE CuotasIndividuales ADD Comprobante NVARCHAR(MAX) NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Grupos') AND name = 'EsPersonal')
    ALTER TABLE Grupos ADD EsPersonal BIT NOT NULL CONSTRAINT DF_Grupos_EsPersonal DEFAULT 0;
GO
