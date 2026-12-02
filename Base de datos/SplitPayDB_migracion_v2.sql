-- =============================================================
-- Migración v2 para una base SplitPayDB YA EXISTENTE.
-- Agrega: multigrupo (UsuarioGrupos) y pagos periódicos (GastosRecurrentes).
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================
USE SplitPayDB;
GO

IF OBJECT_ID('UsuarioGrupos') IS NULL
BEGIN
    CREATE TABLE UsuarioGrupos (
        UsuarioGrupoId INT PRIMARY KEY IDENTITY(1,1),
        UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
        GrupoId INT NOT NULL FOREIGN KEY REFERENCES Grupos(GrupoId),
        Rol VARCHAR(20) NOT NULL CHECK (Rol IN ('Admin', 'Miembro')),
        FechaUnion DATETIME NOT NULL DEFAULT GETDATE(),
        CONSTRAINT UQ_UsuarioGrupo UNIQUE (UsuarioId, GrupoId)
    );
END
GO

-- Copia la pertenencia actual (Usuarios.GrupoId + Rol) a la nueva tabla
INSERT INTO UsuarioGrupos (UsuarioId, GrupoId, Rol)
SELECT u.UsuarioId, u.GrupoId, u.Rol
FROM Usuarios u
WHERE NOT EXISTS (
    SELECT 1 FROM UsuarioGrupos ug WHERE ug.UsuarioId = u.UsuarioId AND ug.GrupoId = u.GrupoId
);
GO

IF OBJECT_ID('GastosRecurrentes') IS NULL
BEGIN
    CREATE TABLE GastosRecurrentes (
        RecurrenteId INT PRIMARY KEY IDENTITY(1,1),
        GrupoId INT NOT NULL FOREIGN KEY REFERENCES Grupos(GrupoId),
        CreadoPorId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
        Concepto VARCHAR(100) NOT NULL,
        Descripcion VARCHAR(300) NULL,
        MontoTotal DECIMAL(10,2) NOT NULL CHECK (MontoTotal > 0),
        Frecuencia VARCHAR(20) NOT NULL CHECK (Frecuencia IN ('Semanal', 'Quincenal', 'Mensual')),
        ProximaFecha DATETIME NOT NULL,
        Activo BIT NOT NULL DEFAULT 1
    );
END
GO
