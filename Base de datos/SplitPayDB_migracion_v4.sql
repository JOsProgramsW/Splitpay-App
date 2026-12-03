-- =============================================================
-- Migración v4 para una base SplitPayDB YA EXISTENTE.
-- Permite crear una cuenta sin grupo: Usuarios.GrupoId pasa a aceptar NULL.
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================
USE SplitPayDB;
GO

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Usuarios') AND name = 'GrupoId' AND is_nullable = 0)
    ALTER TABLE Usuarios ALTER COLUMN GrupoId INT NULL;
GO
