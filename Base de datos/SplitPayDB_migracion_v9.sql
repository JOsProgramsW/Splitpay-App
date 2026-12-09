-- =============================================================
-- Migración v9 para SplitPayDB (rama mig4).
-- Enlaces de invitación que vencen: cada enlace (o QR) tiene un token
-- y una fecha en la que deja de servir (máximo 7 días).
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================

USE SplitPayDB;
GO

IF OBJECT_ID('InvitacionesGrupo') IS NULL
BEGIN
    CREATE TABLE InvitacionesGrupo (
        InvitacionId INT PRIMARY KEY IDENTITY(1,1),
        GrupoId INT NOT NULL FOREIGN KEY REFERENCES Grupos(GrupoId),
        Token VARCHAR(32) NOT NULL UNIQUE,
        CreadoPorId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
        FechaCreacion DATETIME NOT NULL DEFAULT GETDATE(),
        FechaExpira DATETIME NOT NULL
    );
END;
GO
