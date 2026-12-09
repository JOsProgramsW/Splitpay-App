CREATE DATABASE SplitPayDB;
GO
USE SplitPayDB;
GO

CREATE TABLE Grupos (
    GrupoId INT PRIMARY KEY IDENTITY(1,1),
    NombreGrupo VARCHAR(100) NOT NULL,
    CodigoInvitacion VARCHAR(10) NOT NULL UNIQUE,
    FechaCreacion DATETIME NOT NULL DEFAULT GETDATE(),
    EsPersonal BIT NOT NULL DEFAULT 0, -- NUEVO v6: "Mis gastos" de una sola persona
    PresupuestoMensual DECIMAL(12,2) NULL, -- NUEVO v7: presupuesto del mes (lo define el admin)
    Descripcion NVARCHAR(300) NULL, -- NUEVO v8: descripción opcional del grupo
    Uso VARCHAR(20) NULL -- NUEVO v13: para qué es el grupo (Roomies, Viaje, Evento, Pareja, Amigos)
);

CREATE TABLE Usuarios (
    UsuarioId INT PRIMARY KEY IDENTITY(1,1),
    GrupoId INT NULL FOREIGN KEY REFERENCES Grupos(GrupoId), -- CAMBIO v4: NULL si aún no tiene grupo
    NombreCompleto VARCHAR(120) NOT NULL,
    Email VARCHAR(150) NOT NULL UNIQUE,
    PasswordHash VARCHAR(255) NOT NULL,
    Rol VARCHAR(20) NOT NULL CHECK (Rol IN ('Admin', 'Miembro')),
    DatosPago NVARCHAR(200) NULL -- NUEVO v12: cómo pagarle (banco, CLABE o tarjeta)
);

CREATE TABLE GastosComunes (
    GastoId INT PRIMARY KEY IDENTITY(1,1),
    GrupoId INT NOT NULL FOREIGN KEY REFERENCES Grupos(GrupoId),
    CreadoPorId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    Concepto VARCHAR(100) NOT NULL,
    Descripcion VARCHAR(300) NULL,
    Categoria NVARCHAR(40) NULL,
    MontoTotal DECIMAL(10,2) NOT NULL CHECK (MontoTotal > 0),
    FechaGasto DATETIME NOT NULL DEFAULT GETDATE(),
    PagadoPorId INT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId) -- NUEVO v5 (pagos mixtos)
);

CREATE TABLE CuotasIndividuales (
    CuotaId INT PRIMARY KEY IDENTITY(1,1),
    GastoId INT NOT NULL FOREIGN KEY REFERENCES GastosComunes(GastoId) ON DELETE CASCADE,
    UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    MontoAsignado DECIMAL(10,2) NOT NULL CHECK (MontoAsignado > 0),
    EstadoPago VARCHAR(20) NOT NULL DEFAULT 'Pendiente' CHECK (EstadoPago IN ('Pendiente', 'EnRevision', 'Pagado')),
    FechaPago DATETIME NULL,          -- NUEVO (registro de pagos)
    NotaPago NVARCHAR(150) NULL,      -- NUEVO (registro de pagos)
    Comprobante NVARCHAR(MAX) NULL    -- NUEVO v6: foto opcional del comprobante
);

-- NUEVO v12: foto del ticket de un gasto (aparte, para que las listas no la carguen)
CREATE TABLE TicketsGasto (
    GastoId INT NOT NULL PRIMARY KEY FOREIGN KEY REFERENCES GastosComunes(GastoId) ON DELETE CASCADE,
    Foto NVARCHAR(MAX) NOT NULL,
    SubidoPorId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    Fecha DATETIME NOT NULL DEFAULT GETDATE()
);

CREATE TABLE PagosRegistrados (
    PagoId INT PRIMARY KEY IDENTITY(1,1),
    CuotaId INT NOT NULL FOREIGN KEY REFERENCES CuotasIndividuales(CuotaId),
    UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    MontoPagado DECIMAL(10,2) NOT NULL,
    MetodoPago VARCHAR(30) NOT NULL CHECK (MetodoPago IN ('Transferencia', 'Efectivo')),
    ReferenciaFolio VARCHAR(80) NOT NULL,
    EstadoValidacion VARCHAR(20) NOT NULL DEFAULT 'Pendiente' CHECK (EstadoValidacion IN ('Pendiente', 'Aprobado', 'Rechazado')),
    FechaRegistro DATETIME NOT NULL DEFAULT GETDATE()
);

-- ===== NUEVO: Gestión multigrupo =====
-- Un usuario puede estar en varios grupos, con un rol distinto en cada uno.
-- Usuarios.GrupoId se conserva como "grupo principal" (el del registro).
CREATE TABLE UsuarioGrupos (
    UsuarioGrupoId INT PRIMARY KEY IDENTITY(1,1),
    UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    GrupoId INT NOT NULL FOREIGN KEY REFERENCES Grupos(GrupoId),
    Rol VARCHAR(20) NOT NULL CHECK (Rol IN ('Admin', 'Miembro')),
    FechaUnion DATETIME NOT NULL DEFAULT GETDATE(),
    CONSTRAINT UQ_UsuarioGrupo UNIQUE (UsuarioId, GrupoId)
);

-- ===== NUEVO: Pagos periódicos =====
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

-- ===== NUEVO v9 (mig4): enlaces de invitación que vencen (máximo 7 días) =====
CREATE TABLE InvitacionesGrupo (
    InvitacionId INT PRIMARY KEY IDENTITY(1,1),
    GrupoId INT NOT NULL FOREIGN KEY REFERENCES Grupos(GrupoId),
    Token VARCHAR(32) NOT NULL UNIQUE,
    CreadoPorId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    FechaCreacion DATETIME NOT NULL DEFAULT GETDATE(),
    FechaExpira DATETIME NOT NULL
);
