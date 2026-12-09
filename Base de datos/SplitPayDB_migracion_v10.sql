-- =============================================================
-- Migración v10 para SplitPayDB (rama mig4).
-- Ya no existe "Pagó: el grupo". Cada gasto lo pagó una persona y los
-- demás le deben su parte. Los gastos viejos sin "Pagó" quedan como
-- pagados por quien los anotó, y su parte se marca como pagada.
-- Se puede ejecutar más de una vez sin romper nada.
-- =============================================================

USE SplitPayDB;
GO

UPDATE c SET c.EstadoPago = 'Pagado', c.FechaPago = ISNULL(c.FechaPago, GETDATE())
FROM CuotasIndividuales c
JOIN GastosComunes g ON g.GastoId = c.GastoId
WHERE g.PagadoPorId IS NULL AND c.UsuarioId = g.CreadoPorId AND c.EstadoPago <> 'Pagado';
GO

UPDATE GastosComunes SET PagadoPorId = CreadoPorId WHERE PagadoPorId IS NULL;
GO
