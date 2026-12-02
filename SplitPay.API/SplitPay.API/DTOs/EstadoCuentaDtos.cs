namespace SplitPay.API.DTOs;

// NUEVO (estado de cuenta entre fechas y grupos)
public class MovimientoEstadoCuentaDto
{
    public int GastoId { get; set; }
    public DateTime Fecha { get; set; }
    public string Concepto { get; set; } = string.Empty;
    public decimal MontoTotalGasto { get; set; }
    public decimal MiCuota { get; set; }
    public string EstadoPago { get; set; } = string.Empty;
}

public class EstadoCuentaGrupoDto
{
    public int GrupoId { get; set; }
    public string NombreGrupo { get; set; } = string.Empty;
    public decimal TotalGastosGrupo { get; set; }
    public decimal TotalAsignado { get; set; }
    public decimal TotalPagado { get; set; }
    public decimal TotalPendiente { get; set; }
    public List<MovimientoEstadoCuentaDto> Movimientos { get; set; } = new();
}

public class EstadoCuentaDto
{
    public string NombreUsuario { get; set; } = string.Empty;
    public DateTime Desde { get; set; }
    public DateTime Hasta { get; set; }
    public DateTime FechaGeneracion { get; set; }
    public decimal TotalAsignado { get; set; }
    public decimal TotalPagado { get; set; }
    public decimal TotalPendiente { get; set; }
    public List<EstadoCuentaGrupoDto> Grupos { get; set; } = new();
}
