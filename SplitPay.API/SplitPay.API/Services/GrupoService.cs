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
    Task DefinirUsoAsync(int usuarioId, int grupoId, string? uso); // NUEVO (mig4)
    Task ActualizarGrupoAsync(int usuarioId, int grupoId, ActualizarGrupoDto dto); // NUEVO (damc2)
    Task SalirGrupoAsync(int usuarioId, int grupoId); // NUEVO (damc2)
    Task ExpulsarMiembroAsync(int adminId, int grupoId, int miembroId); // NUEVO (damc2)
    Task TransferirAdministracionAsync(int adminId, int grupoId, int nuevoAdminId); // NUEVO (damc2)
    Task<InvitacionDto> CrearInvitacionAsync(int usuarioId, int grupoId, int horas); // NUEVO (mig4)
    Task<MiGrupoDto> UnirsePorEnlaceAsync(int usuarioId, string token); // NUEVO (mig4)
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
            Descripcion = string.IsNullOrWhiteSpace(dto.Descripcion) ? null : dto.Descripcion.Trim(),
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

        return await AgregarMiembroAsync(usuarioId, grupo);
    }

    // NUEVO (mig4): lo mismo que con el código, pero con el token de un enlace o QR que no haya vencido
    public async Task<MiGrupoDto> UnirsePorEnlaceAsync(int usuarioId, string token)
    {
        var invitacion = await _context.InvitacionesGrupo.FirstOrDefaultAsync(i => i.Token == token.Trim());
        if (invitacion == null || !ReglasGrupo.EnlaceVigente(invitacion.FechaExpira, DateTime.Now))
            throw new InvalidOperationException("Este enlace ya venció o no existe. Pide uno nuevo.");

        var grupo = await _context.Grupos.FirstAsync(g => g.GrupoId == invitacion.GrupoId);
        return await AgregarMiembroAsync(usuarioId, grupo);
    }

    // NUEVO (mig4): cualquier miembro puede crear un enlace que dure de 1 hora a 7 días
    public async Task<InvitacionDto> CrearInvitacionAsync(int usuarioId, int grupoId, int horas)
    {
        _ = await ObtenerMembresiaAsync(usuarioId, grupoId)
            ?? throw new UnauthorizedAccessException("No perteneces a este grupo.");
        var grupo = await _context.Grupos.FirstAsync(g => g.GrupoId == grupoId);
        if (grupo.EsPersonal) throw new InvalidOperationException("A Mis gastos no se puede invitar a nadie.");

        var error = ReglasGrupo.ValidarHoras(horas);
        if (error != null) throw new ArgumentException(error);

        var invitacion = new InvitacionGrupo
        {
            GrupoId = grupoId,
            Token = Guid.NewGuid().ToString("N"),
            CreadoPorId = usuarioId,
            FechaExpira = DateTime.Now.AddHours(horas)
        };
        _context.InvitacionesGrupo.Add(invitacion);
        await _context.SaveChangesAsync();
        return new InvitacionDto { Token = invitacion.Token, FechaExpira = invitacion.FechaExpira };
    }

    // CAMBIO (mig4): lo comparten "unirse con código" y "unirse con enlace"
    private async Task<MiGrupoDto> AgregarMiembroAsync(int usuarioId, Grupo grupo)
    {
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

    // NUEVO (mig4): el admin elige para qué es el grupo (o lo deja sin elegir con null)
    public async Task DefinirUsoAsync(int usuarioId, int grupoId, string? uso)
    {
        var membresia = await ObtenerMembresiaAsync(usuarioId, grupoId)
            ?? throw new UnauthorizedAccessException("No perteneces a este grupo.");
        var grupo = await _context.Grupos.FirstAsync(g => g.GrupoId == grupoId);
        var error = ReglasUso.Validar(membresia.Rol == "Admin", grupo.EsPersonal, uso);
        if (error != null)
        {
            if (membresia.Rol != "Admin") throw new UnauthorizedAccessException(error);
            throw new ArgumentException(error);
        }
        grupo.Uso = uso;
        await _context.SaveChangesAsync();
    }

    // NUEVO (damc2): el admin cambia el nombre y la descripción del grupo
    public async Task ActualizarGrupoAsync(int usuarioId, int grupoId, ActualizarGrupoDto dto)
    {
        await ObtenerAdminAsync(usuarioId, grupoId, "editar este grupo");
        var grupo = await _context.Grupos.FirstAsync(g => g.GrupoId == grupoId);
        if (grupo.EsPersonal)
            throw new InvalidOperationException("Mis gastos no se puede editar.");

        var nombre = dto.NombreGrupo.Trim();
        if (string.IsNullOrWhiteSpace(nombre))
            throw new ArgumentException("El nombre del grupo es obligatorio.");

        grupo.NombreGrupo = nombre;
        grupo.Descripcion = string.IsNullOrWhiteSpace(dto.Descripcion) ? null : dto.Descripcion.Trim();
        await _context.SaveChangesAsync();
    }

    // NUEVO (damc2, CAMBIO mig4: reglas en ReglasGrupo): la persona deja el grupo
    public async Task SalirGrupoAsync(int usuarioId, int grupoId)
    {
        var membresia = await ObtenerMembresiaAsync(usuarioId, grupoId)
            ?? throw new UnauthorizedAccessException("No perteneces a este grupo.");
        var grupo = await _context.Grupos.FirstAsync(g => g.GrupoId == grupoId);
        var totalAdmins = await _context.UsuarioGrupos.CountAsync(m => m.GrupoId == grupoId && m.Rol == "Admin");
        var totalMiembros = await _context.UsuarioGrupos.CountAsync(m => m.GrupoId == grupoId);

        var error = ReglasGrupo.ValidarSalida(grupo.EsPersonal, membresia.Rol == "Admin", totalAdmins, totalMiembros);
        if (error != null) throw new InvalidOperationException(error);

        await QuitarDelGrupoAsync(membresia);
    }

    // NUEVO (damc2): el admin saca a un miembro
    public async Task ExpulsarMiembroAsync(int adminId, int grupoId, int miembroId)
    {
        await ObtenerAdminAsync(adminId, grupoId, "expulsar a un miembro");
        var grupo = await _context.Grupos.FirstAsync(g => g.GrupoId == grupoId);
        var miembro = await ObtenerMembresiaAsync(miembroId, grupoId)
            ?? throw new InvalidOperationException("Esa persona ya no está en el grupo.");

        var error = ReglasGrupo.ValidarExpulsion(grupo.EsPersonal, adminId == miembroId, miembro.Rol == "Admin");
        if (error != null) throw new InvalidOperationException(error);

        await QuitarDelGrupoAsync(miembro);
    }

    // NUEVO (damc2): el admin le pasa la administración a otro miembro y queda como miembro
    public async Task TransferirAdministracionAsync(int adminId, int grupoId, int nuevoAdminId)
    {
        var admin = await ObtenerAdminAsync(adminId, grupoId, "pasar la administración");
        var grupo = await _context.Grupos.FirstAsync(g => g.GrupoId == grupoId);
        var nuevo = await ObtenerMembresiaAsync(nuevoAdminId, grupoId)
            ?? throw new InvalidOperationException("Esa persona ya no está en el grupo.");

        var error = ReglasGrupo.ValidarTransferencia(grupo.EsPersonal, adminId == nuevoAdminId, nuevo.Rol == "Admin");
        if (error != null) throw new InvalidOperationException(error);

        admin.Rol = "Miembro";
        nuevo.Rol = "Admin";
        await _context.SaveChangesAsync();
    }

    // NUEVO (mig4): membresía de alguien que debe ser admin del grupo
    private async Task<UsuarioGrupo> ObtenerAdminAsync(int usuarioId, int grupoId, string accion)
    {
        var membresia = await ObtenerMembresiaAsync(usuarioId, grupoId)
            ?? throw new UnauthorizedAccessException("No perteneces a este grupo.");
        if (membresia.Rol != "Admin")
            throw new UnauthorizedAccessException($"Solo el administrador puede {accion}.");
        return membresia;
    }

    // NUEVO (mig4): borra la membresía; si era su grupo principal, pasa al siguiente que tenga.
    // Sus cuotas y gastos se quedan en el grupo como historial.
    private async Task QuitarDelGrupoAsync(UsuarioGrupo membresia)
    {
        _context.UsuarioGrupos.Remove(membresia);

        var usuario = await _context.Usuarios.FindAsync(membresia.UsuarioId);
        if (usuario != null && usuario.GrupoId == membresia.GrupoId)
        {
            usuario.GrupoId = await _context.UsuarioGrupos
                .Where(m => m.UsuarioId == membresia.UsuarioId && m.GrupoId != membresia.GrupoId)
                .OrderBy(m => m.FechaUnion)
                .Select(m => (int?)m.GrupoId)
                .FirstOrDefaultAsync();
        }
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
            Descripcion = grupo.Descripcion,
            CodigoInvitacion = grupo.CodigoInvitacion,
            Rol = rol,
            TotalMiembros = totalMiembros,
            DeudaPendiente = deuda,
            EsPersonal = grupo.EsPersonal,
            Uso = grupo.Uso // NUEVO (mig4)
        };
    }
}
