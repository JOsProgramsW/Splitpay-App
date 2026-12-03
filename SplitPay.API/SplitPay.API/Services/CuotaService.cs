using Microsoft.EntityFrameworkCore;
using SplitPay.API.Data;
using SplitPay.API.DTOs;
using SplitPay.API.Models;

namespace SplitPay.API.Services;

// NUEVO (registro de pagos): reportar, aprobar y rechazar el pago de una cuota.
public interface ICuotaService
{
    Task<(bool Exito, string Mensaje, string? Estado)> ReportarAsync(int cuotaId, int grupoId, int usuarioId, bool esAdmin, string? nota);
    Task<(bool Exito, string Mensaje, string? Estado)> AprobarAsync(int cuotaId, int grupoId, bool esAdmin);
    Task<(bool Exito, string Mensaje, string? Estado)> RechazarAsync(int cuotaId, int grupoId, bool esAdmin);
    Task<List<CuotaRevisionDto>> ListarEnRevisionAsync(int grupoId);
}

public class CuotaService : ICuotaService
{
    private readonly AppDbContext _context;

    public CuotaService(AppDbContext context)
    {
        _context = context;
    }

    // La cuota debe pertenecer a un gasto del grupo indicado (evita tocar cuotas de otros grupos)
    private async Task<CuotaIndividual?> BuscarAsync(int cuotaId, int grupoId) =>
        await (from c in _context.CuotasIndividuales
               join g in _context.GastosComunes on c.GastoId equals g.GastoId
               where c.CuotaId == cuotaId && g.GrupoId == grupoId
               select c).FirstOrDefaultAsync();

    public async Task<(bool, string, string?)> ReportarAsync(int cuotaId, int grupoId, int usuarioId, bool esAdmin, string? nota)
    {
        var cuota = await BuscarAsync(cuotaId, grupoId);
        if (cuota == null) return (false, "Cuota no encontrada en tu grupo.", null);

        var (nuevo, mensaje) = ReglasPago.Reportar(cuota.EstadoPago, cuota.UsuarioId == usuarioId, esAdmin);
        if (nuevo == null) return (false, mensaje, cuota.EstadoPago);

        cuota.EstadoPago = nuevo;
        cuota.FechaPago = DateTime.Now;
        cuota.NotaPago = string.IsNullOrWhiteSpace(nota) ? null : nota.Trim();
        await _context.SaveChangesAsync();
        return (true, mensaje, nuevo);
    }

    public async Task<(bool, string, string?)> AprobarAsync(int cuotaId, int grupoId, bool esAdmin)
    {
        var cuota = await BuscarAsync(cuotaId, grupoId);
        if (cuota == null) return (false, "Cuota no encontrada en tu grupo.", null);

        var (nuevo, mensaje) = ReglasPago.Aprobar(cuota.EstadoPago, esAdmin);
        if (nuevo == null) return (false, mensaje, cuota.EstadoPago);

        cuota.EstadoPago = nuevo;
        cuota.FechaPago ??= DateTime.Now; // si el admin registra un pago en efectivo, queda la fecha de hoy
        await _context.SaveChangesAsync();
        return (true, mensaje, nuevo);
    }

    public async Task<(bool, string, string?)> RechazarAsync(int cuotaId, int grupoId, bool esAdmin)
    {
        var cuota = await BuscarAsync(cuotaId, grupoId);
        if (cuota == null) return (false, "Cuota no encontrada en tu grupo.", null);

        var (nuevo, mensaje) = ReglasPago.Rechazar(cuota.EstadoPago, esAdmin);
        if (nuevo == null) return (false, mensaje, cuota.EstadoPago);

        cuota.EstadoPago = nuevo;
        cuota.FechaPago = null;
        await _context.SaveChangesAsync();
        return (true, mensaje, nuevo);
    }

    public async Task<List<CuotaRevisionDto>> ListarEnRevisionAsync(int grupoId) =>
        await (from c in _context.CuotasIndividuales
               join g in _context.GastosComunes on c.GastoId equals g.GastoId
               join u in _context.Usuarios on c.UsuarioId equals u.UsuarioId
               where g.GrupoId == grupoId && c.EstadoPago == ReglasPago.EnRevision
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
