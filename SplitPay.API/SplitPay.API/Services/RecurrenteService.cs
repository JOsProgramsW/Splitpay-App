using Microsoft.EntityFrameworkCore;
using SplitPay.API.Data;
using SplitPay.API.DTOs;
using SplitPay.API.Models;

namespace SplitPay.API.Services;

// NUEVO (pagos periódicos)
public interface IRecurrenteService
{
    Task<List<RecurrenteResponseDto>> ListarAsync(int grupoId);
    Task<RecurrenteResponseDto> CrearAsync(int grupoId, int usuarioId, CrearRecurrenteDto dto);
    Task<bool> CambiarEstadoAsync(int recurrenteId, int grupoId, bool activo);
    Task<bool> EliminarAsync(int recurrenteId, int grupoId);
    Task<int> GenerarGastosPendientesAsync(int grupoId);
    Task<GastoResponseDto?> RegistrarPagoAsync(int recurrenteId, int grupoId, int usuarioId, DateTime fechaPrevista);
}

public class RecurrenteService : IRecurrenteService
{

    private readonly AppDbContext _context;
    private readonly IGastoService _gastoService;

    public RecurrenteService(AppDbContext context, IGastoService gastoService)
    {
        _context = context;
        _gastoService = gastoService;
    }

    public async Task<List<RecurrenteResponseDto>> ListarAsync(int grupoId)
    {
        var lista = await _context.GastosRecurrentes
            .Where(r => r.GrupoId == grupoId)
            .OrderBy(r => r.ProximaFecha)
            .ToListAsync();

        return lista.Select(ADto).ToList();
    }

    public async Task<RecurrenteResponseDto> CrearAsync(int grupoId, int usuarioId, CrearRecurrenteDto dto)
    {
        var recurrente = new GastoRecurrente
        {
            GrupoId = grupoId,
            CreadoPorId = usuarioId,
            Concepto = dto.Concepto.Trim(),
            Descripcion = dto.Descripcion?.Trim(),
            MontoTotal = dto.MontoTotal,
            Frecuencia = dto.Frecuencia,
            ProximaFecha = (dto.FechaInicio ?? DateTime.Today).Date,
            Activo = true
        };

        _context.GastosRecurrentes.Add(recurrente);
        await _context.SaveChangesAsync();

        return ADto(recurrente);
    }

    public async Task<bool> CambiarEstadoAsync(int recurrenteId, int grupoId, bool activo)
    {
        var r = await _context.GastosRecurrentes
            .FirstOrDefaultAsync(x => x.RecurrenteId == recurrenteId && x.GrupoId == grupoId);
        if (r == null) return false;

        r.Activo = activo;
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> EliminarAsync(int recurrenteId, int grupoId)
    {
        var r = await _context.GastosRecurrentes
            .FirstOrDefaultAsync(x => x.RecurrenteId == recurrenteId && x.GrupoId == grupoId);
        if (r == null) return false;

        // Solo se borra la plantilla; los gastos ya generados se conservan.
        _context.GastosRecurrentes.Remove(r);
        await _context.SaveChangesAsync();
        return true;
    }

    /// <summary>
    /// Conserva la compatibilidad con los puntos de consulta anteriores. Los gastos se registran al confirmar el pago.
    /// </summary>
    public async Task<int> GenerarGastosPendientesAsync(int grupoId)
    {
        await Task.CompletedTask;
        return 0;
    }

    public async Task<GastoResponseDto?> RegistrarPagoAsync(int recurrenteId, int grupoId, int usuarioId, DateTime fechaPrevista)
    {
        await using var transaccion = await _context.Database.BeginTransactionAsync();
        var r = await _context.GastosRecurrentes.AsNoTracking()
            .FirstOrDefaultAsync(x => x.RecurrenteId == recurrenteId && x.GrupoId == grupoId && x.Activo);
        if (r == null) return null;
        if (r.ProximaFecha.Date != fechaPrevista.Date) throw new InvalidOperationException("El pago ya fue registrado. Actualiza la lista.");
        var siguiente = CalcularSiguienteFecha(r.ProximaFecha, r.Frecuencia);
        var apartado = await _context.GastosRecurrentes
            .Where(x => x.RecurrenteId == recurrenteId && x.GrupoId == grupoId && x.Activo && x.ProximaFecha == r.ProximaFecha)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.ProximaFecha, siguiente));
        if (apartado == 0) throw new InvalidOperationException("El pago ya fue registrado. Actualiza la lista.");
        var gasto = await _gastoService.CrearGastoConProrrateoAsync(grupoId, usuarioId, new CreateGastoDto
        {
            Concepto = r.Concepto,
            Descripcion = $"Pago periódico ({r.Frecuencia}). {r.Descripcion}".Trim(),
            MontoTotal = r.MontoTotal,
            PagadoPorId = usuarioId,
        });
        await transaccion.CommitAsync();
        return gasto;
    }

    public static DateTime CalcularSiguienteFecha(DateTime fecha, string frecuencia)
    {
        return frecuencia switch
        {
            "Semanal" => fecha.AddDays(7),
            "Quincenal" => fecha.AddDays(15),
            _ => fecha.AddMonths(1) // Mensual
        };
    }

    private static RecurrenteResponseDto ADto(GastoRecurrente r) => new()
    {
        RecurrenteId = r.RecurrenteId,
        Concepto = r.Concepto,
        Descripcion = r.Descripcion,
        MontoTotal = r.MontoTotal,
        Frecuencia = r.Frecuencia,
        ProximaFecha = r.ProximaFecha,
        Activo = r.Activo
    };
}
