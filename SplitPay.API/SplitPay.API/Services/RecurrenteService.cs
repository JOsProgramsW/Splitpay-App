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
}

public class RecurrenteService : IRecurrenteService
{
    // Tope de seguridad: si la app no se abrió en mucho tiempo, no se generan más de 24 gastos de golpe por plantilla.
    private const int MaxGeneracionesPorPlantilla = 24;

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

        // Si el primer cobro es hoy (o una fecha pasada) se genera de inmediato
        await GenerarGastosPendientesAsync(grupoId);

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
    /// Genera los gastos cuya fecha ya llegó. Se llama cada vez que se consulta el grupo
    /// (generación "perezosa"), así no se necesita un servicio en segundo plano.
    /// </summary>
    public async Task<int> GenerarGastosPendientesAsync(int grupoId)
    {
        var hoy = DateTime.Today;
        var pendientes = await _context.GastosRecurrentes
            .Where(r => r.GrupoId == grupoId && r.Activo && r.ProximaFecha <= hoy)
            .ToListAsync();

        int generados = 0;
        foreach (var r in pendientes)
        {
            int vueltas = 0;
            while (r.ProximaFecha <= hoy && vueltas < MaxGeneracionesPorPlantilla)
            {
                // CAMBIO (mig3): Inicio pide varias cosas a la vez y cada consulta generaba el mismo cobro
                // (salía repetido). Ahora cada fecha se "aparta" en la base de datos antes de crear el gasto:
                // solo la consulta que logra mover la fecha crea el gasto; las demás ven que ya no está y se detienen.
                var fecha = r.ProximaFecha;
                var siguiente = CalcularSiguienteFecha(fecha, r.Frecuencia);
                var apartado = await _context.GastosRecurrentes
                    .Where(x => x.RecurrenteId == r.RecurrenteId && x.ProximaFecha == fecha)
                    .ExecuteUpdateAsync(s => s.SetProperty(x => x.ProximaFecha, siguiente));
                if (apartado == 0) break; // otra consulta ya generó este cobro

                await _gastoService.CrearGastoConProrrateoAsync(grupoId, r.CreadoPorId, new CreateGastoDto
                {
                    Concepto = r.Concepto,
                    Descripcion = $"Pago periódico ({r.Frecuencia}). {r.Descripcion}".Trim(),
                    MontoTotal = r.MontoTotal
                }, fecha);

                r.ProximaFecha = siguiente;
                vueltas++;
                generados++;
            }
        }

        if (generados > 0)
            await _context.SaveChangesAsync();

        return generados;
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
