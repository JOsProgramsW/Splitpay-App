using Microsoft.EntityFrameworkCore;
using SplitPay.API.Data;
using SplitPay.API.Models;

namespace SplitPay.API.Repositories;

public class GastoRepository : IGastoRepository
{
    private readonly AppDbContext _context;

    public GastoRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<Grupo?> ObtenerGrupoConMiembrosAsync(int grupoId)
    {
        return await _context.Grupos
            .FirstOrDefaultAsync(g => g.GrupoId == grupoId);
    }

    public async Task<List<Usuario>> ObtenerMiembrosGrupoAsync(int grupoId)
    {
        // CAMBIO (multigrupo): los miembros salen de la tabla UsuarioGrupos, no de Usuarios.GrupoId
        var usuarioIds = _context.UsuarioGrupos
            .Where(m => m.GrupoId == grupoId)
            .Select(m => m.UsuarioId);

        return await _context.Usuarios
            .Where(u => usuarioIds.Contains(u.UsuarioId))
            .OrderBy(u => u.UsuarioId)
            .ToListAsync();
    }

    public async Task<List<UsuarioGrupo>> ObtenerMembresiasGrupoAsync(int grupoId)
    {
        return await _context.UsuarioGrupos
            .Where(m => m.GrupoId == grupoId)
            .ToListAsync();
    }

    public async Task<GastoComun> CrearGastoConCuotasTransaccionalAsync(GastoComun gasto, List<CuotaIndividual> cuotas)
    {
        if (_context.Database.CurrentTransaction != null)
        {
            _context.GastosComunes.Add(gasto);
            await _context.SaveChangesAsync();
            foreach (var cuota in cuotas) cuota.GastoId = gasto.GastoId;
            _context.CuotasIndividuales.AddRange(cuotas);
            await _context.SaveChangesAsync();
            return gasto;
        }
        using var transaction = await _context.Database.BeginTransactionAsync();
        try
        {
            _context.GastosComunes.Add(gasto);
            await _context.SaveChangesAsync();

            foreach (var cuota in cuotas)
            {
                cuota.GastoId = gasto.GastoId;
            }

            _context.CuotasIndividuales.AddRange(cuotas);
            await _context.SaveChangesAsync();

            await transaction.CommitAsync();
            return gasto;
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<List<GastoComun>> ObtenerGastosPorGrupoAsync(int grupoId)
    {
        return await _context.GastosComunes
            .Where(g => g.GrupoId == grupoId)
            .OrderByDescending(g => g.FechaGasto)
            .ToListAsync();
    }

    public async Task<GastoComun?> ObtenerGastoDetalleAsync(int gastoId, int grupoId)
    {
        return await _context.GastosComunes
            .FirstOrDefaultAsync(g => g.GastoId == gastoId && g.GrupoId == grupoId);
    }

    public async Task<bool> ActualizarGastoAsync(GastoComun gasto)
    {
        _context.GastosComunes.Update(gasto);
        return await _context.SaveChangesAsync() > 0;
    }

    public async Task<bool> ActualizarGastoPersonalAsync(GastoComun gasto, decimal monto)
    {
        var cuotas = await _context.CuotasIndividuales.Where(c => c.GastoId == gasto.GastoId).ToListAsync();
        if (cuotas.Count != 1) throw new InvalidOperationException("El gasto personal tiene un reparto inesperado.");
        gasto.MontoTotal = monto;
        cuotas[0].MontoAsignado = monto;
        return await _context.SaveChangesAsync() > 0;
    }

    public async Task<bool> TieneCuotasPagadasAsync(int gastoId, int? sinContarUsuarioId = null)
    {
        return await _context.CuotasIndividuales
            .AnyAsync(c => c.GastoId == gastoId && c.EstadoPago == "Pagado" && c.UsuarioId != sinContarUsuarioId);
    }

    public async Task<bool> EliminarGastoAsync(GastoComun gasto)
    {
        // NUEVO (mig4): la foto del ticket se va con el gasto
        _context.TicketsGasto.RemoveRange(_context.TicketsGasto.Where(t => t.GastoId == gasto.GastoId));
        _context.GastosComunes.Remove(gasto);
        return await _context.SaveChangesAsync() > 0;
    }

    // NUEVO (mig4): qué gastos tienen foto del ticket, sin traer las fotos
    public async Task<HashSet<int>> GastosConTicketAsync(int grupoId) =>
        (await (from t in _context.TicketsGasto
                join g in _context.GastosComunes on t.GastoId equals g.GastoId
                where g.GrupoId == grupoId
                select t.GastoId).ToListAsync()).ToHashSet();

    public async Task<string?> ObtenerTicketAsync(int gastoId) =>
        await _context.TicketsGasto.Where(t => t.GastoId == gastoId).Select(t => t.Foto).FirstOrDefaultAsync();

    public async Task GuardarTicketAsync(int gastoId, int usuarioId, string? foto)
    {
        var actual = await _context.TicketsGasto.FindAsync(gastoId);
        if (foto == null) { if (actual != null) _context.TicketsGasto.Remove(actual); }
        else if (actual == null) _context.TicketsGasto.Add(new TicketGasto { GastoId = gastoId, Foto = foto, SubidoPorId = usuarioId });
        else { actual.Foto = foto; actual.SubidoPorId = usuarioId; actual.Fecha = DateTime.Now; }
        await _context.SaveChangesAsync();
    }

    public async Task<List<CuotaIndividual>> ObtenerCuotasPorGrupoAsync(int grupoId)
    {
        var gastoIds = await _context.GastosComunes
            .Where(g => g.GrupoId == grupoId)
            .Select(g => g.GastoId)
            .ToListAsync();

        // CAMBIO (mig2): no se trae la foto del comprobante (pesa); solo se marca si existe con "".
        return await _context.CuotasIndividuales
            .Where(c => gastoIds.Contains(c.GastoId))
            .Select(c => new CuotaIndividual
            {
                CuotaId = c.CuotaId,
                GastoId = c.GastoId,
                UsuarioId = c.UsuarioId,
                MontoAsignado = c.MontoAsignado,
                EstadoPago = c.EstadoPago,
                FechaPago = c.FechaPago,
                NotaPago = c.NotaPago,
                Comprobante = c.Comprobante != null ? "" : null
            })
            .ToListAsync();
    }
}
