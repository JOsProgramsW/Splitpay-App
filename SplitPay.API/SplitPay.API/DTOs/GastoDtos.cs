using System.ComponentModel.DataAnnotations;

namespace SplitPay.API.DTOs;

public class CreateGastoDto
{
    [Required(ErrorMessage = "El concepto es obligatorio.")]
    [MaxLength(100)]
    public string Concepto { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Descripcion { get; set; }

    [Required]
    [Range(0.01, 9999999.99, ErrorMessage = "El monto total debe ser mayor a 0.")]
    public decimal MontoTotal { get; set; }

    public DateTime? FechaGasto { get; set; }
    [MaxLength(40)]
    public string? Categoria { get; set; }

    // NUEVO (pagos mixtos)
    // Quién pagó la cuenta. CAMBIO (mig4): vacío = quien anota el gasto (ya no "el grupo").
    public int? PagadoPorId { get; set; }

    // Entre quiénes se divide. Vacío = entre todos los miembros.
    public List<int>? ParticipantesIds { get; set; }

    // NUEVO (mig3): cuánto paga alguien en particular. Solo los montos fijados;
    // lo que sobra se reparte en partes iguales entre los demás. Vacío = partes iguales.
    public List<MontoPersonaDto>? Montos { get; set; }
}

public class MontoPersonaDto
{
    public int UsuarioId { get; set; }
    public decimal Monto { get; set; }
}

public class UpdateGastoDto
{
    [Required(ErrorMessage = "El concepto es obligatorio.")]
    [MaxLength(100)]
    public string Concepto { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Descripcion { get; set; }

    [Range(0.01, 9999999.99)]
    public decimal? MontoTotal { get; set; }
    public DateTime? FechaGasto { get; set; }
    [MaxLength(40)]
    public string? Categoria { get; set; }
}

public class CuotaDetalleDto
{
    public int CuotaId { get; set; }
    public int UsuarioId { get; set; }
    public string NombreUsuario { get; set; } = string.Empty;
    public decimal MontoAsignado { get; set; }
    public string EstadoPago { get; set; } = string.Empty;
    public DateTime? FechaPago { get; set; }   // NUEVO (registro de pagos)
    public string? NotaPago { get; set; }      // NUEVO (registro de pagos)
    public bool TieneComprobante { get; set; } // NUEVO (mig2): la foto se pide aparte, solo si se quiere ver
}

public class GastoResponseDto
{
    public int GastoId { get; set; }
    public string Concepto { get; set; } = string.Empty;
    public string? Descripcion { get; set; }
    public string? Categoria { get; set; }
    public decimal MontoTotal { get; set; }
    public DateTime FechaGasto { get; set; }
    public string CreadoPor { get; set; } = string.Empty;
    public int CreadoPorId { get; set; } // NUEVO (mig4): quien lo anotó puede poner la foto del ticket
    public int? PagadoPorId { get; set; }   // NUEVO (pagos mixtos)
    public string? PagadoPor { get; set; }  // NUEVO (pagos mixtos): nombre de quien pagó
    public int TotalCuotas { get; set; }
    public int CuotasPagadas { get; set; }
    public bool TieneTicket { get; set; } // NUEVO (mig4): la foto se pide aparte
    public List<CuotaDetalleDto> Cuotas { get; set; } = new();
}

// NUEVO (mig4): foto del ticket como data URL
public class TicketDto
{
    [Required] public string Foto { get; set; } = string.Empty;
}

public class MiembroGrupoDto
{
    public int UsuarioId { get; set; }
    public string NombreCompleto { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Rol { get; set; } = string.Empty;
    public decimal DeudaPendiente { get; set; } // NUEVO (mig4): se avisa antes de que salga o lo expulsen
    public decimal PorCobrar { get; set; }      // NUEVO (mig4): lo que otros le deben a esta persona
}

// NUEVO (mig4): una deuda con una persona ("le debes $300 a Ana" / "Beto te debe $300")
public class SaldoDto
{
    public int UsuarioId { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public decimal Monto { get; set; }
    public string? DatosPago { get; set; } // NUEVO (mig4): solo cuando tú le debes a esta persona
}

public class GrupoResumenDto
{
    public int GrupoId { get; set; }
    public string NombreGrupo { get; set; } = string.Empty;
    public string CodigoInvitacion { get; set; } = string.Empty;
    public decimal DeudaPendienteIndividual { get; set; }
    public decimal TotalPorRecaudarGrupo { get; set; }
    public decimal TotalRecaudadoGrupo { get; set; }
    public int TotalMiembros { get; set; }
    public List<MiembroGrupoDto> Miembros { get; set; } = new();
    public bool EsPersonal { get; set; }        // NUEVO (mig2, sin grupo)
    public decimal GastadoEsteMes { get; set; } // NUEVO (mig2): suma de los gastos de este mes
    public decimal? PresupuestoMensual { get; set; } // NUEVO (mig3)
    public decimal TeDeben { get; set; }                 // NUEVO (mig4): lo que te deben a ti
    public List<SaldoDto> Debes { get; set; } = new();   // NUEVO (mig4): a quién le debes
    public List<SaldoDto> DeudoresTuyos { get; set; } = new(); // NUEVO (mig4): quién te debe
    public List<SaldoDto> Cuentas { get; set; } = new(); // NUEVO (mig4): neto con cada persona (+ te debe, − le debes)
}
