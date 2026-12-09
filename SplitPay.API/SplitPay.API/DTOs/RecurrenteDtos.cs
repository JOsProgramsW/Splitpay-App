using System.ComponentModel.DataAnnotations;

namespace SplitPay.API.DTOs;

// NUEVO (pagos periódicos)
public class CrearRecurrenteDto
{
    [Required(ErrorMessage = "El concepto es obligatorio.")]
    [MaxLength(100)]
    public string Concepto { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Descripcion { get; set; }

    [Range(0.01, 9999999.99, ErrorMessage = "El monto total debe ser mayor a 0.")]
    public decimal MontoTotal { get; set; }

    [Required]
    [RegularExpression("Semanal|Quincenal|Mensual", ErrorMessage = "Frecuencia válida: Semanal, Quincenal o Mensual.")]
    public string Frecuencia { get; set; } = "Mensual";

    /// <summary>Fecha del primer cobro. Si se omite, se usa hoy.</summary>
    public DateTime? FechaInicio { get; set; }
}

public class CambiarEstadoRecurrenteDto
{
    public bool Activo { get; set; }
}

public class RegistrarRecurrenteDto
{
    [Required]
    public DateTime? FechaPrevista { get; set; }
}

public class RecurrenteResponseDto
{
    public int RecurrenteId { get; set; }
    public string Concepto { get; set; } = string.Empty;
    public string? Descripcion { get; set; }
    public decimal MontoTotal { get; set; }
    public string Frecuencia { get; set; } = string.Empty;
    public DateTime ProximaFecha { get; set; }
    public bool Activo { get; set; }
}
