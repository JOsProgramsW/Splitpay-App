using System.ComponentModel.DataAnnotations;

namespace SplitPay.API.DTOs;

public class RegisterRequestDto
{
    // CAMBIO (v7): el nombre ya no se pide al crear la cuenta; la app lo pide al entrar por primera vez
    public string NombreCompleto { get; set; } = string.Empty;
    [Required, EmailAddress] public string Email { get; set; } = string.Empty;
    [Required, MinLength(6)] public string Password { get; set; } = string.Empty;
    // CAMBIO (registro sin grupo): "SoloCuenta" (nuevo, por defecto) crea la cuenta sin grupo;
    // "CrearGrupo" y "UnirseGrupo" se conservan para clientes anteriores.
    public string TipoRegistro { get; set; } = "SoloCuenta";
    public string? NombreGrupo { get; set; } // Obligatorio si TipoRegistro == "CrearGrupo"
    public string? CodigoInvitacion { get; set; } // Obligatorio si TipoRegistro == "UnirseGrupo"
}

// NUEVO: nombre que la persona escribe la primera vez que entra
public class ActualizarNombreDto
{
    [Required, MaxLength(120)] public string NombreCompleto { get; set; } = string.Empty;
}

// NUEVO (mig4): datos para que te paguen (texto libre: banco, CLABE o tarjeta). Vacío = borrarlos.
public class DatosPagoDto
{
    [MaxLength(200)] public string? DatosPago { get; set; }
}

public class LoginRequestDto
{
    [Required, EmailAddress] public string Email { get; set; } = string.Empty;
    [Required] public string Password { get; set; } = string.Empty;
}

public class AuthResponseDto
{
    public string Token { get; set; } = string.Empty;
    public int UsuarioId { get; set; }
    public string NombreCompleto { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Rol { get; set; } = string.Empty;
    public int? GrupoId { get; set; }  // null si todavía no tiene grupo
    public string NombreGrupo { get; set; } = string.Empty;
    public string CodigoInvitacion { get; set; } = string.Empty;
    public bool EsPersonal { get; set; } // NUEVO (mig2): su grupo principal es "Mis gastos"
}