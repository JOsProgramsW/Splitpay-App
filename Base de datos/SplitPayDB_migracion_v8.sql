-- =============================================================
-- Migración v8 para SplitPayDB.
-- Agrega descripción opcional a los grupos.
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================

USE SplitPayDB;
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.columns
    WHERE object_id = OBJECT_ID('Grupos')
      AND name = 'Descripcion'
)
BEGIN
    ALTER TABLE Grupos
    ADD Descripcion NVARCHAR(300) NULL;
END;
GO
