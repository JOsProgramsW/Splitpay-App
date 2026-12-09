-- Categoría opcional: los gastos anteriores siguen clasificándose por concepto.
IF COL_LENGTH('dbo.GastosComunes', 'Categoria') IS NULL
    ALTER TABLE dbo.GastosComunes ADD Categoria NVARCHAR(40) NULL;
