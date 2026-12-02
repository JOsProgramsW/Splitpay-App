using Microsoft.EntityFrameworkCore;
using SplitPay.API.Data;
using SplitPay.API.DTOs;

namespace SplitPay.API.Services;

// NUEVO (estado de cuenta entre fechas y grupos seleccionados)
public interface IEstadoCuentaService
{
    Task<EstadoCuentaDto> GenerarAsync(int usuarioId, DateTime desde, DateTime hasta, List<int> grupoIds);
}

public class EstadoCuentaService : IEstadoCuentaService
{
    private readonly AppDbContext _context;

    public EstadoCuentaService(AppDbContext context)
    {
        _context = context;
    }

    public async Task<EstadoCuentaDto> GenerarAsync(int usuarioId, DateTime desde, DateTime hasta, List<int> grupoIds)
    {
        var usuario = await _context.Usuarios.FirstAsync(u => u.UsuarioId == usuarioId);

        // Solo se permiten grupos a los que el usuario pertenece. Si no manda ninguno, se usan todos.
        var misGrupos = await _context.UsuarioGrupos
            .Where(m => m.UsuarioId == usuarioId)
            .Select(m => m.GrupoId)
            .ToListAsync();

        var gruposValidos = grupoIds.Count == 0
            ? misGrupos
            : grupoIds.Where(id => misGrupos.Contains(id)).Distinct().ToList();

        var inicio = desde.Date;
        var finExclusivo = hasta.Date.AddDays(1); // "hasta" incluye todo ese día

        var estado = new EstadoCuentaDto
        {
            NombreUsuario = usuario.NombreCompleto,
            Desde = inicio,
            Hasta = hasta.Date,
            FechaGeneracion = DateTime.Now
        };

        foreach (var grupoId in gruposValidos)
        {
            var grupo = await _context.Grupos.FirstAsync(g => g.GrupoId == grupoId);

            var gastos = await _context.GastosComunes
                .Where(g => g.GrupoId == grupoId && g.FechaGasto >= inicio && g.FechaGasto < finExclusivo)
                .OrderBy(g => g.FechaGasto)
                .ToListAsync();

            var gastoIds = gastos.Select(g => g.GastoId).ToList();
            var misCuotas = await _context.CuotasIndividuales
                .Where(c => gastoIds.Contains(c.GastoId) && c.UsuarioId == usuarioId)
                .ToListAsync();

            var detalleGrupo = new EstadoCuentaGrupoDto
            {
                GrupoId = grupo.GrupoId,
                NombreGrupo = grupo.NombreGrupo,
                TotalGastosGrupo = gastos.Sum(g => g.MontoTotal)
            };

            foreach (var gasto in gastos)
            {
                var cuota = misCuotas.FirstOrDefault(c => c.GastoId == gasto.GastoId);
                if (cuota == null) continue; // El gasto se creó antes de que el usuario entrara al grupo

                detalleGrupo.Movimientos.Add(new MovimientoEstadoCuentaDto
                {
                    GastoId = gasto.GastoId,
                    Fecha = gasto.FechaGasto,
                    Concepto = gasto.Concepto,
                    MontoTotalGasto = gasto.MontoTotal,
                    MiCuota = cuota.MontoAsignado,
                    EstadoPago = cuota.EstadoPago
                });
            }

            detalleGrupo.TotalAsignado = detalleGrupo.Movimientos.Sum(m => m.MiCuota);
            detalleGrupo.TotalPagado = detalleGrupo.Movimientos.Where(m => m.EstadoPago == "Pagado").Sum(m => m.MiCuota);
            detalleGrupo.TotalPendiente = detalleGrupo.TotalAsignado - detalleGrupo.TotalPagado;

            estado.Grupos.Add(detalleGrupo);
        }

        estado.TotalAsignado = estado.Grupos.Sum(g => g.TotalAsignado);
        estado.TotalPagado = estado.Grupos.Sum(g => g.TotalPagado);
        estado.TotalPendiente = estado.Grupos.Sum(g => g.TotalPendiente);

        return estado;
    }
}
