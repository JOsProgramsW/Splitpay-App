using Microsoft.EntityFrameworkCore;
using SplitPay.API.Data;
using SplitPay.API.DTOs;
using SplitPay.API.Models;

namespace SplitPay.API.Services;

// NUEVO (multigrupo): todo lo relacionado con los grupos a los que pertenece un usuario.
public interface IGrupoService
{
    Task<UsuarioGrupo?> ObtenerMembresiaAsync(int usuarioId, int grupoId);
    Task<List<MiGrupoDto>> ListarMisGruposAsync(int usuarioId);
    Task<MiGrupoDto> CrearGrupoAsync(int usuarioId, CrearGrupoDto dto);
    Task<MiGrupoDto> UnirseGrupoAsync(int usuarioId, UnirseGrupoDto dto);
    Task<MiGrupoDto> ObtenerOCrearPersonalAsync(int usuarioId); // NUEVO (mig2, sin grupo)
    Task DefinirPresupuestoAsync(int usuarioId, int grupoId, decimal? monto); // NUEVO (mig3)
}

public class GrupoService : IGrupoService
{
    private readonly AppDbContext _context;

    public GrupoService(AppDbContext context)
    {
        _context = context;
    }

    // NUEVO (registro sin grupo): el primer grupo que crea o al que se une queda como su grupo principal
    private async Task AsignarGrupoPrincipalSiNoTieneAsync(int usuarioId, int grupoId)
    {
        var usuario = await _context.Usuarios.FindAsync(usuarioId);
        if (usuario != null && usuario.GrupoId == null)
            usuario.GrupoId = grupoId;
    }

    public async Task<UsuarioGrupo?> ObtenerMembresiaAsync(int usuarioId, int grupoId)
    {
        return await _context.UsuarioGrupos
            .FirstOrDefaultAsync(m => m.UsuarioId == usuarioId && m.GrupoId == grupoId);
    }

    public async Task<List<MiGrupoDto>> ListarMisGruposAsync(int usuarioId)
    {
        var membresias = await _context.UsuarioGrupos
            .Where(m => m.UsuarioId == usuarioId)
            .ToListAsync();

        var resultado = new List<MiGrupoDto>();
        foreach (var m in membresias)
        {
            resultado.Add(await ArmarDtoAsync(m.GrupoId, usuarioId, m.Rol));
        }
        return resultado.OrderBy(g => g.NombreGrupo).ToList();
    }

    public async Task<MiGrupoDto> CrearGrupoAsync(int usuarioId, CrearGrupoDto dto)
    {
        var grupo = new Grupo
        {
            NombreGrupo = dto.NombreGrupo.Trim(),
            CodigoInvitacion = Guid.NewGuid().ToString("N")[..6].ToUpper()
        };
        _context.Grupos.Add(grupo);
        await _context.SaveChangesAsync();

        // Quien crea el grupo queda como Admin de ese grupo
        _context.UsuarioGrupos.Add(new UsuarioGrupo { UsuarioId = usuarioId, GrupoId = grupo.GrupoId, Rol = "Admin" });
        await AsignarGrupoPrincipalSiNoTieneAsync(usuarioId, grupo.GrupoId);
        await _context.SaveChangesAsync();

        return await ArmarDtoAsync(grupo.GrupoId, usuarioId, "Admin");
    }

    public async Task<MiGrupoDto> UnirseGrupoAsync(int usuarioId, UnirseGrupoDto dto)
    {
        var codigo = dto.CodigoInvitacion.Trim().ToUpper();
        // CAMBIO (mig2): a "Mis gastos" de otra persona no se puede entrar
        var grupo = await _context.Grupos.FirstOrDefaultAsync(g => g.CodigoInvitacion == codigo && !g.EsPersonal)
            ?? throw new InvalidOperationException("Código de invitación inválido.");

        if (await ObtenerMembresiaAsync(usuarioId, grupo.GrupoId) != null)
            throw new InvalidOperationException("Ya perteneces a este grupo.");

        _context.UsuarioGrupos.Add(new UsuarioGrupo { UsuarioId = usuarioId, GrupoId = grupo.GrupoId, Rol = "Miembro" });
        await AsignarGrupoPrincipalSiNoTieneAsync(usuarioId, grupo.GrupoId);
        await _context.SaveChangesAsync();

        return await ArmarDtoAsync(grupo.GrupoId, usuarioId, "Miembro");
    }

    // NUEVO (mig2, sin grupo): "Mis gastos" es un grupo de una sola persona. Así se reusa todo
    // (gastos, periódicos, estado de cuenta) sin tablas nuevas. Si ya existe, se regresa el mismo.
    public async Task<MiGrupoDto> ObtenerOCrearPersonalAsync(int usuarioId)
    {
        var existente = await (from m in _context.UsuarioGrupos
                               join g in _context.Grupos on m.GrupoId equals g.GrupoId
                               where m.UsuarioId == usuarioId && g.EsPersonal
                               select g.GrupoId).FirstOrDefaultAsync();
        if (existente != 0) return await ArmarDtoAsync(existente, usuarioId, "Admin");

        var grupo = new Grupo
        {
            NombreGrupo = "Mis gastos",
            CodigoInvitacion = Guid.NewGuid().ToString("N")[..6].ToUpper(),
            EsPersonal = true
        };
        _context.Grupos.Add(grupo);
        await _context.SaveChangesAsync();

        _context.UsuarioGrupos.Add(new UsuarioGrupo { UsuarioId = usuarioId, GrupoId = grupo.GrupoId, Rol = "Admin" });
        await AsignarGrupoPrincipalSiNoTieneAsync(usuarioId, grupo.GrupoId);
        await _context.SaveChangesAsync();

        return await ArmarDtoAsync(grupo.GrupoId, usuarioId, "Admin");
    }

    // NUEVO (mig3): define o quita (null) el presupuesto mensual del grupo
    public async Task DefinirPresupuestoAsync(int usuarioId, int grupoId, decimal? monto)
    {
        var membresia = await ObtenerMembresiaAsync(usuarioId, grupoId)
            ?? throw new UnauthorizedAccessException("No perteneces a este grupo.");
        var error = ReglasPresupuesto.Validar(membresia.Rol == "Admin", monto);
        if (error != null)
        {
            if (membresia.Rol != "Admin") throw new UnauthorizedAccessException(error);
            throw new ArgumentException(error);
        }
        var grupo = await _context.Grupos.FirstAsync(g => g.GrupoId == grupoId);
        grupo.PresupuestoMensual = monto;
        await _context.SaveChangesAsync();
    }

    private async Task<MiGrupoDto> ArmarDtoAsync(int grupoId, int usuarioId, string rol)
    {
        var grupo = await _context.Grupos.FirstAsync(g => g.GrupoId == grupoId);
        var totalMiembros = await _context.UsuarioGrupos.CountAsync(m => m.GrupoId == grupoId);

        var gastoIds = _context.GastosComunes.Where(g => g.GrupoId == grupoId).Select(g => g.GastoId);
        var deuda = await _context.CuotasIndividuales
            .Where(c => gastoIds.Contains(c.GastoId) && c.UsuarioId == usuarioId && c.EstadoPago != "Pagado")
            .SumAsync(c => (decimal?)c.MontoAsignado) ?? 0;

        return new MiGrupoDto
        {
            GrupoId = grupo.GrupoId,
            NombreGrupo = grupo.NombreGrupo,
            CodigoInvitacion = grupo.CodigoInvitacion,
            Rol = rol,
            TotalMiembros = totalMiembros,
            DeudaPendiente = deuda,
            EsPersonal = grupo.EsPersonal
        };
    }
}
