-- =============================================================
-- Migración v12 para una base SplitPayDB YA EXISTENTE (rama mig4).
-- 1) Datos para que te paguen (banco, CLABE o tarjeta) en cada usuario.
-- 2) Foto del ticket de un gasto, en su propia tabla para que las listas no la carguen.
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================
USE SplitPayDB;
GO

IF COL_LENGTH('dbo.Usuarios', 'DatosPago') IS NULL
    ALTER TABLE dbo.Usuarios ADD DatosPago NVARCHAR(200) NULL;
GO

IF OBJECT_ID('dbo.TicketsGasto') IS NULL
    CREATE TABLE dbo.TicketsGasto (
        GastoId INT NOT NULL PRIMARY KEY FOREIGN KEY REFERENCES dbo.GastosComunes(GastoId) ON DELETE CASCADE,
        Foto NVARCHAR(MAX) NOT NULL,
        SubidoPorId INT NOT NULL FOREIGN KEY REFERENCES dbo.Usuarios(UsuarioId),
        Fecha DATETIME NOT NULL DEFAULT GETDATE()
    );
GO
