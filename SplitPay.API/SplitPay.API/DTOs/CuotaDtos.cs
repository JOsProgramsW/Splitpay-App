using System.ComponentModel.DataAnnotations;

namespace SplitPay.API.DTOs;

// NUEVO (registro de pagos)
public class ReportarPagoDto
{
    // Opcional: referencia de transferencia, "efectivo", etc.
    [MaxLength(150)]
    public string? Nota { get; set; }

    // NUEVO (mig2): foto opcional del comprobante ("data:image/jpeg;base64,..."). Tope de ~2 MB.
    [MaxLength(2_800_000, ErrorMessage = "La foto del comprobante es demasiado grande.")]
    public string? Comprobante { get; set; }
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
    public bool TieneComprobante { get; set; } // NUEVO (mig2)
}
