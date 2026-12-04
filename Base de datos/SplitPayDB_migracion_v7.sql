-- =============================================================
-- Migración v7 para una base SplitPayDB YA EXISTENTE (rama mig3).
-- Presupuesto mensual por grupo: lo define el admin y todos los miembros ven el mismo.
-- En "Mis gastos" es el presupuesto personal. NULL = sin presupuesto.
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================
USE SplitPayDB;
GO

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Grupos') AND name = 'PresupuestoMensual')
    ALTER TABLE Grupos ADD PresupuestoMensual DECIMAL(12,2) NULL;
GO
