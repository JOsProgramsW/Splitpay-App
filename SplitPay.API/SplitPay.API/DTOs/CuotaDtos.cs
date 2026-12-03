using System.ComponentModel.DataAnnotations;

namespace SplitPay.API.DTOs;

// NUEVO (registro de pagos)
public class ReportarPagoDto
{
    // Opcional: referencia de transferencia, "efectivo", etc.
    [MaxLength(150)]
    public string? Nota { get; set; }
}

public class CuotaRevisionDto
{
    public int CuotaId { get; set; }
    public int GastoId { get; set; }
    public string Concepto { get; set; } = string.Empty;
    public int UsuarioId { get; set; }
    public string NombreUsuario { get; set; } = string.Empty;
    public decimal MontoAsignado { get; set; }
    public string EstadoPago { get; set; } = string.Empty;
    public DateTime? FechaPago { get; set; }
    public string? NotaPago { get; set; }
}
