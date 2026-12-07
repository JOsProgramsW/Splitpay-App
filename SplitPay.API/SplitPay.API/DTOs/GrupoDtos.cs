using System.ComponentModel.DataAnnotations;

namespace SplitPay.API.DTOs;

// NUEVO (multigrupo)
public class MiGrupoDto
{
    public int GrupoId { get; set; }
    public string NombreGrupo { get; set; } = string.Empty;
    public string? Descripcion { get; set; }
    public string CodigoInvitacion { get; set; } = string.Empty;
    public string Rol { get; set; } = string.Empty;
    public int TotalMiembros { get; set; }
    public decimal DeudaPendiente { get; set; }
    public bool EsPersonal { get; set; } // NUEVO (mig2, sin grupo)
}

public class CrearGrupoDto
{
    [Required(ErrorMessage = "El nombre del grupo es obligatorio.")]
    [MaxLength(100)]
    public string NombreGrupo { get; set; } = string.Empty;
}

public class UnirseGrupoDto
{
    [Required(ErrorMessage = "El código de invitación es obligatorio.")]
    [MaxLength(10)]
    public string CodigoInvitacion { get; set; } = string.Empty;
}

// NUEVO (mig3): cuerpo de PUT /api/Grupos/{id}/presupuesto. null quita el presupuesto.
public class PresupuestoDto
{
    public decimal? Monto { get; set; }
}

public class TransferirAdministracionDto
{
    public int NuevoAdminId { get; set; }
}

public class ActualizarGrupoDto
{
    [Required(ErrorMessage = "El nombre del grupo es obligatorio.")]
    [MaxLength(100)]
    public string NombreGrupo { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Descripcion { get; set; }
}