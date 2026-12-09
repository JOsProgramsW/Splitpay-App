using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SplitPay.API.Models;

public class Grupo
{
    [Key] public int GrupoId { get; set; }
    [Required, MaxLength(100)] public string NombreGrupo { get; set; } = string.Empty;
    
    [MaxLength(300)] public string? Descripcion { get; set; } // NUEVO (damc2)
    [Required, MaxLength(10)] public string CodigoInvitacion { get; set; } = string.Empty;
    public DateTime FechaCreacion { get; set; } = DateTime.Now;
    // NUEVO (mig2, sin grupo): "Mis gastos" de una sola persona. No se puede invitar a nadie.
    public bool EsPersonal { get; set; }
    // NUEVO (mig3): presupuesto del mes. Lo define el admin; null = sin presupuesto.
    [Column(TypeName = "decimal(12,2)")] public decimal? PresupuestoMensual { get; set; }
    // NUEVO (mig4): para qué es el grupo (Roomies, Viaje, Evento, Pareja, Amigos); null = no lo eligieron
    [MaxLength(20)] public string? Uso { get; set; }
    public ICollection<Usuario> Usuarios { get; set; } = new List<Usuario>();
}

public class Usuario
{
    [Key] public int UsuarioId { get; set; }
    // CAMBIO (registro sin grupo): null mientras el usuario no cree un grupo ni se una a uno
    public int? GrupoId { get; set; }
    [ForeignKey("GrupoId")] public Grupo? Grupo { get; set; }
    [Required, MaxLength(120)] public string NombreCompleto { get; set; } = string.Empty;
    [Required, MaxLength(150)] public string Email { get; set; } = string.Empty;
    [Required] public string PasswordHash { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Rol { get; set; } = "Miembro"; // "Admin" o "Miembro"
    // NUEVO (mig4): cómo pagarle (banco, CLABE o tarjeta). Solo se muestra a quien le debe.
    [MaxLength(200)] public string? DatosPago { get; set; }
}

[Table("GastosComunes")]
public class GastoComun
{
    [Key]
    public int GastoId { get; set; }
    public int GrupoId { get; set; }
    public int CreadoPorId { get; set; }
    public string Concepto { get; set; } = string.Empty;
    public string? Descripcion { get; set; }
    [MaxLength(40)]
    public string? Categoria { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal MontoTotal { get; set; }
    public DateTime FechaGasto { get; set; } = DateTime.Now;

    // NUEVO (pagos mixtos): miembro que pagó la cuenta completa (por ejemplo en un restaurante).
    // null = el gasto lo cobra el grupo (el admin), como antes.
    public int? PagadoPorId { get; set; }
}

[Table("CuotasIndividuales")]
public class CuotaIndividual
{
    [Key]
    public int CuotaId { get; set; }
    public int GastoId { get; set; }
    public int UsuarioId { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal MontoAsignado { get; set; }
    public string EstadoPago { get; set; } = "Pendiente";

    // NUEVO (registro de pagos): cuándo se reportó/aprobó el pago y una nota opcional
    public DateTime? FechaPago { get; set; }

    [MaxLength(150)]
    public string? NotaPago { get; set; }

    // NUEVO (mig2): foto opcional del comprobante, como "data:image/jpeg;base64,..." (la app la reduce antes de mandarla)
    public string? Comprobante { get; set; }
}
// ===== NUEVO: Gestión multigrupo =====
// Un usuario puede pertenecer a varios grupos y tener un rol distinto en cada uno.
[Table("UsuarioGrupos")]
public class UsuarioGrupo
{
    [Key]
    public int UsuarioGrupoId { get; set; }
    public int UsuarioId { get; set; }
    public int GrupoId { get; set; }
    [Required, MaxLength(20)] public string Rol { get; set; } = "Miembro"; // "Admin" o "Miembro"
    public DateTime FechaUnion { get; set; } = DateTime.Now;
}

// ===== NUEVO: Pagos periódicos (gastos recurrentes) =====
// Plantilla de un gasto que se repite (renta, internet, luz...).
// Cada vez que llega la ProximaFecha se genera un GastoComun normal con su prorrateo.
[Table("GastosRecurrentes")]
public class GastoRecurrente
{
    [Key]
    public int RecurrenteId { get; set; }
    public int GrupoId { get; set; }
    public int CreadoPorId { get; set; }
    [Required, MaxLength(100)] public string Concepto { get; set; } = string.Empty;
    [MaxLength(300)] public string? Descripcion { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal MontoTotal { get; set; }

    [Required, MaxLength(20)] public string Frecuencia { get; set; } = "Mensual"; // "Semanal", "Quincenal" o "Mensual"
    public DateTime ProximaFecha { get; set; }
    public bool Activo { get; set; } = true;
}

// NUEVO (mig4): foto del ticket de un gasto, en su propia tabla para que las listas no la carguen.
[Table("TicketsGasto")]
public class TicketGasto
{
    [Key, DatabaseGenerated(DatabaseGeneratedOption.None)] public int GastoId { get; set; }
    [Required] public string Foto { get; set; } = string.Empty; // "data:image/jpeg;base64,..." reducida por la app
    public int SubidoPorId { get; set; }
    public DateTime Fecha { get; set; } = DateTime.Now;
}

// NUEVO (mig4): enlace o QR para unirse a un grupo. Deja de servir en FechaExpira (máximo 7 días).
[Table("InvitacionesGrupo")]
public class InvitacionGrupo
{
    [Key] public int InvitacionId { get; set; }
    public int GrupoId { get; set; }
    [Required, MaxLength(32)] public string Token { get; set; } = string.Empty;
    public int CreadoPorId { get; set; }
    public DateTime FechaCreacion { get; set; } = DateTime.Now;
    public DateTime FechaExpira { get; set; }
}
