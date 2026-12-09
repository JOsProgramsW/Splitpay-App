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
    public string? Uso { get; set; } // NUEVO (mig4): para qué es el grupo
}

public class CrearGrupoDto
{
    [Required(ErrorMessage = "El nombre del grupo es obligatorio.")]
    [MaxLength(100)]
    public string NombreGrupo { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Descripcion { get; set; }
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

// NUEVO (mig4): cuerpo de PUT /api/Grupos/{id}/uso. null = omitir.
public class UsoGrupoDto
{
    [MaxLength(20)]
    public string? Uso { get; set; }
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

// NUEVO (mig4): cuerpo de POST /api/Grupos/{id}/invitaciones. De 1 a 168 horas (7 días).
public class CrearInvitacionDto
{
    public int Horas { get; set; } = 24;
}

// NUEVO (mig4): el enlace creado
public class InvitacionDto
{
    public string Token { get; set; } = string.Empty;
    public DateTime FechaExpira { get; set; }
}

// NUEVO (mig4): cuerpo de POST /api/Grupos/unirse-enlace
public class UnirseEnlaceDto
{
    [Required(ErrorMessage = "Falta el enlace.")]
    [MaxLength(32)]
    public string Token { get; set; } = string.Empty;
}
