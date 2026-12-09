using SplitPay.API.DTOs;

namespace SplitPay.API.Services;

public interface IGastoService
{
    Task<GrupoResumenDto> ObtenerResumenGrupoAsync(int grupoId, int usuarioId);
    // CAMBIO: parámetro opcional "fecha" para que los pagos periódicos registren la fecha que les tocaba
    Task<GastoResponseDto> CrearGastoConProrrateoAsync(int grupoId, int creadoPorId, CreateGastoDto dto, DateTime? fecha = null);
    Task<List<GastoResponseDto>> ListarGastosGrupoAsync(int grupoId, string? filtroEstado = null);
    Task<GastoResponseDto?> ObtenerDetalleGastoAsync(int gastoId, int grupoId);
    Task<bool> ActualizarGastoAsync(int gastoId, int grupoId, UpdateGastoDto dto);
    Task<(bool Exito, string Mensaje)> EliminarGastoAsync(int gastoId, int grupoId);
    Task<string?> ObtenerTicketAsync(int gastoId, int grupoId); // NUEVO (mig4)
    Task<(bool Exito, string Mensaje)> GuardarTicketAsync(int gastoId, int grupoId, int usuarioId, bool esAdmin, string? foto); // NUEVO (mig4)
}