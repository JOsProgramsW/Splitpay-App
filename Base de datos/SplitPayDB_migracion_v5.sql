-- =============================================================
-- Migración v5 para una base SplitPayDB YA EXISTENTE.
-- Pagos mixtos: un miembro paga la cuenta completa y los demás le pagan a él.
-- GastosComunes.PagadoPorId guarda quién pagó (NULL = lo cobra el grupo, como antes).
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================
USE SplitPayDB;
GO

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('GastosComunes') AND name = 'PagadoPorId')
    ALTER TABLE GastosComunes ADD PagadoPorId INT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId);
GO
