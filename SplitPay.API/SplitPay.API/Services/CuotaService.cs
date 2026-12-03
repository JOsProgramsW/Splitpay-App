using Microsoft.EntityFrameworkCore;
using SplitPay.API.Data;
using SplitPay.API.DTOs;
using SplitPay.API.Models;

namespace SplitPay.API.Services;

// NUEVO (registro de pagos): reportar, aprobar y rechazar el pago de una cuota.
// CAMBIO (pagos mixtos): aprobar y rechazar ya no son solo del admin; los hace quien cobra el gasto
// (el admin si lo cobra el grupo, o el miembro que pagó la cuenta). Ver ReglasPago.EsRevisor.
public interface ICuotaService
{
    Task<(bool Exito, string Mensaje, string? Estado)> ReportarAsync(int cuotaId, int grupoId, int usuarioId, bool esAdmin, string? nota);
    Task<(bool Exito, string Mensaje, string? Estado)> AprobarAsync(int cuotaId, int grupoId, int usuarioId, bool esAdmin);
    Task<(bool Exito, string Mensaje, string? Estado)> RechazarAsync(int cuotaId, int grupoId, int usuarioId, bool esAdmin);
    Task<List<CuotaRevisionDto>> ListarEnRevisionAsync(int grupoId, int usuarioId, bool esAdmin);
}

public class CuotaService : ICuotaService
{
    private readonly AppDbContext _context;

    public CuotaService(AppDbContext context)
    {
        _context = context;
    }

    // La cuota debe pertenecer a un gasto del grupo indicado (evita tocar cuotas de otros grupos).
    // CAMBIO (pagos mixtos): también regresa quién pagó el gasto, para saber quién lo revisa.
    private async Task<(CuotaIndividual? Cuota, int? PagadoPorId)> BuscarAsync(int cuotaId, int grupoId)
    {
        var dato = await (from c in _context.CuotasIndividuales
                          join g in _context.GastosComunes on c.GastoId equals g.GastoId
                          where c.CuotaId == cuotaId && g.GrupoId == grupoId
                          select new { Cuota = c, g.PagadoPorId }).FirstOrDefaultAsync();
        return (dato?.Cuota, dato?.PagadoPorId);
    }

    public async Task<(bool, string, string?)> ReportarAsync(int cuotaId, int grupoId, int usuarioId, bool esAdmin, string? nota)
    {
        var (cuota, pagadoPorId) = await BuscarAsync(cuotaId, grupoId);
        if (cuota == null) return (false, "Cuota no encontrada en tu grupo.", null);

        var esRevisor = ReglasPago.EsRevisor(usuarioId, esAdmin, pagadoPorId);
        var (nuevo, mensaje) = ReglasPago.Reportar(cuota.EstadoPago, cuota.UsuarioId == usuarioId, esRevisor);
        if (nuevo == null) return (false, mensaje, cuota.EstadoPago);

        cuota.EstadoPago = nuevo;
        cuota.FechaPago = DateTime.Now;
        cuota.NotaPago = string.IsNullOrWhiteSpace(nota) ? null : nota.Trim();
        await _context.SaveChangesAsync();
        return (true, mensaje, nuevo);
    }

    public async Task<(bool, string, string?)> AprobarAsync(int cuotaId, int grupoId, int usuarioId, bool esAdmin)
    {
        var (cuota, pagadoPorId) = await BuscarAsync(cuotaId, grupoId);
        if (cuota == null) return (false, "Cuota no encontrada en tu grupo.", null);

        var (nuevo, mensaje) = ReglasPago.Aprobar(cuota.EstadoPago, ReglasPago.EsRevisor(usuarioId, esAdmin, pagadoPorId));
        if (nuevo == null) return (false, mensaje, cuota.EstadoPago);

        cuota.EstadoPago = nuevo;
        cuota.FechaPago ??= DateTime.Now; // pago en efectivo / "Ya me pagó": queda la fecha de hoy
        await _context.SaveChangesAsync();
        return (true, mensaje, nuevo);
    }

    public async Task<(bool, string, string?)> RechazarAsync(int cuotaId, int grupoId, int usuarioId, bool esAdmin)
    {
        var (cuota, pagadoPorId) = await BuscarAsync(cuotaId, grupoId);
        if (cuota == null) return (false, "Cuota no encontrada en tu grupo.", null);

        var (nuevo, mensaje) = ReglasPago.Rechazar(cuota.EstadoPago, ReglasPago.EsRevisor(usuarioId, esAdmin, pagadoPorId));
        if (nuevo == null) return (false, mensaje, cuota.EstadoPago);

        cuota.EstadoPago = nuevo;
        cuota.FechaPago = null;
        await _context.SaveChangesAsync();
        return (true, mensaje, nuevo);
    }

    // CAMBIO (pagos mixtos): cada quien ve solo los pagos que le toca revisar.
    //   Admin: los de gastos del grupo + los de gastos que él pagó.  Miembro: los de gastos que él pagó.
    public async Task<List<CuotaRevisionDto>> ListarEnRevisionAsync(int grupoId, int usuarioId, bool esAdmin) =>
        await (from c in _context.CuotasIndividuales
               join g in _context.GastosComunes on c.GastoId equals g.GastoId
               join u in _context.Usuarios on c.UsuarioId equals u.UsuarioId
               where g.GrupoId == grupoId && c.EstadoPago == ReglasPago.EnRevision
                     && ((g.PagadoPorId == null && esAdmin) || g.PagadoPorId == usuarioId)
               orderby c.FechaPago
               select new CuotaRevisionDto
               {
                   CuotaId = c.CuotaId,
                   GastoId = g.GastoId,
                   Concepto = g.Concepto,
                   UsuarioId = u.UsuarioId,
                   NombreUsuario = u.NombreCompleto,
                   MontoAsignado = c.MontoAsignado,
                   EstadoPago = c.EstadoPago,
                   FechaPago = c.FechaPago,
                   NotaPago = c.NotaPago,
               }).ToListAsync();
}
