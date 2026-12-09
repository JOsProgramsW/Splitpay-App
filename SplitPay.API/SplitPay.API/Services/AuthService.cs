using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using SplitPay.API.Data;
using SplitPay.API.DTOs;
using SplitPay.API.Models;

namespace SplitPay.API.Services;

public interface IAuthService
{
    Task<AuthResponseDto> RegisterAsync(RegisterRequestDto dto);
    Task<AuthResponseDto> LoginAsync(LoginRequestDto dto);
    Task<string> ActualizarNombreAsync(int usuarioId, string nombreCompleto);
    Task DescartarRegistroIncompletoAsync(int usuarioId);
    Task<string?> ObtenerDatosPagoAsync(int usuarioId); // NUEVO (mig4)
    Task<string?> GuardarDatosPagoAsync(int usuarioId, string? datos); // NUEVO (mig4)
}

public class AuthService : IAuthService
{
    private readonly AppDbContext _context;
    private readonly IConfiguration _config;

    public AuthService(AppDbContext context, IConfiguration config)
    {
        _context = context;
        _config = config;
    }

    // NUEVO: guarda el nombre de la persona (pantalla "¿Cómo te llamas?" de la app)
    public async Task<string> ActualizarNombreAsync(int usuarioId, string nombreCompleto)
    {
        var nombre = (nombreCompleto ?? string.Empty).Trim();
        if (nombre.Length == 0) throw new Exception("Escribe tu nombre.");
        var usuario = await _context.Usuarios.FindAsync(usuarioId) ?? throw new Exception("Usuario no encontrado.");
        usuario.NombreCompleto = nombre;
        await _context.SaveChangesAsync();
        return nombre;
    }

    // NUEVO (mig4): cómo pagarle a esta persona
    public async Task<string?> ObtenerDatosPagoAsync(int usuarioId) =>
        (await _context.Usuarios.FindAsync(usuarioId))?.DatosPago;

    public async Task<string?> GuardarDatosPagoAsync(int usuarioId, string? datos)
    {
        var texto = (datos ?? string.Empty).Trim();
        if (texto.Length > 200) throw new Exception("Escribe menos de 200 letras.");
        var usuario = await _context.Usuarios.FindAsync(usuarioId) ?? throw new Exception("Usuario no encontrado.");
        usuario.DatosPago = texto.Length == 0 ? null : texto;
        await _context.SaveChangesAsync();
        return usuario.DatosPago;
    }

    // NUEVO: si alguien crea su cuenta y en "¿Cómo te llamas?" elige "Usar otra cuenta",
    // el registro no se terminó y la cuenta se borra. Solo aplica a cuentas sin nombre y sin
    // ningún dato (grupos, gastos, cuotas o pagos periódicos), así nunca se borra una cuenta en uso.
    public async Task DescartarRegistroIncompletoAsync(int usuarioId)
    {
        var usuario = await _context.Usuarios.FindAsync(usuarioId);
        if (usuario == null) return; // ya no existe: nada que hacer

        if (!string.IsNullOrWhiteSpace(usuario.NombreCompleto))
            throw new Exception("La cuenta ya está completa; no se borra.");

        var tieneDatos =
            await _context.UsuarioGrupos.AnyAsync(m => m.UsuarioId == usuarioId) ||
            await _context.GastosComunes.AnyAsync(g => g.CreadoPorId == usuarioId) ||
            await _context.CuotasIndividuales.AnyAsync(c => c.UsuarioId == usuarioId) ||
            await _context.GastosRecurrentes.AnyAsync(r => r.CreadoPorId == usuarioId);
        if (tieneDatos)
            throw new Exception("La cuenta ya tiene datos; no se borra.");

        _context.Usuarios.Remove(usuario);
        await _context.SaveChangesAsync();
    }

    public async Task<AuthResponseDto> RegisterAsync(RegisterRequestDto dto)
    {
        if (await _context.Usuarios.AnyAsync(u => u.Email == dto.Email))
            throw new Exception("El correo electrónico ya está registrado.");

        Grupo? grupo = null;
        string rolAsignado = "Miembro";

        if (dto.TipoRegistro == "CrearGrupo")
        {
            if (string.IsNullOrWhiteSpace(dto.NombreGrupo))
                throw new Exception("Debe especificar el nombre del grupo.");

            grupo = new Grupo
            {
                NombreGrupo = dto.NombreGrupo.Trim(),
                CodigoInvitacion = Guid.NewGuid().ToString("N")[..6].ToUpper()
            };
            _context.Grupos.Add(grupo);
            await _context.SaveChangesAsync();
            rolAsignado = "Admin";
        }
        else if (dto.TipoRegistro == "UnirseGrupo")
        {
            if (string.IsNullOrWhiteSpace(dto.CodigoInvitacion))
                throw new Exception("Debe ingresar un código de invitación.");

            grupo = await _context.Grupos.FirstOrDefaultAsync(g => g.CodigoInvitacion == dto.CodigoInvitacion.Trim().ToUpper())
                ?? throw new Exception("Código de invitación inválido.");
            rolAsignado = "Miembro";
        }

        var usuario = new Usuario
        {
            GrupoId = grupo?.GrupoId, // sin grupo si solo se creó la cuenta
            NombreCompleto = (dto.NombreCompleto ?? string.Empty).Trim(), // vacío = se pide después
            Email = dto.Email.Trim().ToLower(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            Rol = rolAsignado
        };

        _context.Usuarios.Add(usuario);
        await _context.SaveChangesAsync();

        // NUEVO (multigrupo): se registra también la membresía con su rol en ese grupo
        if (grupo != null)
        {
            _context.UsuarioGrupos.Add(new UsuarioGrupo { UsuarioId = usuario.UsuarioId, GrupoId = grupo.GrupoId, Rol = rolAsignado });
            await _context.SaveChangesAsync();
        }

        return GenerarRespuestaConToken(usuario, grupo, rolAsignado);
    }

    public async Task<AuthResponseDto> LoginAsync(LoginRequestDto dto)
    {
        var usuario = await _context.Usuarios
            .Include(u => u.Grupo)
            .FirstOrDefaultAsync(u => u.Email == dto.Email.Trim().ToLower());

        if (usuario == null || !BCrypt.Net.BCrypt.Verify(dto.Password, usuario.PasswordHash))
            throw new Exception("Credenciales incorrectas.");

        // NUEVO (multigrupo): usuarios creados antes de este cambio no tienen membresía; se crea al vuelo.
        if (usuario.GrupoId != null &&
            !await _context.UsuarioGrupos.AnyAsync(m => m.UsuarioId == usuario.UsuarioId && m.GrupoId == usuario.GrupoId))
        {
            _context.UsuarioGrupos.Add(new UsuarioGrupo { UsuarioId = usuario.UsuarioId, GrupoId = usuario.GrupoId.Value, Rol = usuario.Rol });
            await _context.SaveChangesAsync();
        }

        // Grupo con el que entra: el principal; si no tiene, el primero al que se unió; si no, ninguno
        var membresia = await _context.UsuarioGrupos
            .Where(m => m.UsuarioId == usuario.UsuarioId)
            .OrderByDescending(m => m.GrupoId == usuario.GrupoId)
            .ThenBy(m => m.FechaUnion)
            .FirstOrDefaultAsync();
        var grupo = membresia == null ? null : await _context.Grupos.FindAsync(membresia.GrupoId);

        return GenerarRespuestaConToken(usuario, grupo, membresia?.Rol ?? "Miembro");
    }

    private AuthResponseDto GenerarRespuestaConToken(Usuario usuario, Grupo? grupo, string rol)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new Claim(JwtRegisteredClaimNames.Sub, usuario.UsuarioId.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, usuario.Email),
            new Claim(ClaimTypes.Role, rol),
        };
        if (grupo != null) claims.Add(new Claim("GrupoId", grupo.GrupoId.ToString()));

        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddDays(7),
            signingCredentials: creds
        );

        return new AuthResponseDto
        {
            Token = new JwtSecurityTokenHandler().WriteToken(token),
            UsuarioId = usuario.UsuarioId,
            NombreCompleto = usuario.NombreCompleto,
            Email = usuario.Email,
            Rol = rol,
            GrupoId = grupo?.GrupoId,
            NombreGrupo = grupo?.NombreGrupo ?? string.Empty,
            CodigoInvitacion = grupo?.CodigoInvitacion ?? string.Empty,
            EsPersonal = grupo?.EsPersonal ?? false
        };
    }
}