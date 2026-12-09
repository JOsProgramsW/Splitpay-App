using SplitPay.API.Models;

namespace SplitPay.API.Repositories;

public interface IGastoRepository
{
    Task<Grupo?> ObtenerGrupoConMiembrosAsync(int grupoId);
    Task<List<Usuario>> ObtenerMiembrosGrupoAsync(int grupoId);
    Task<List<UsuarioGrupo>> ObtenerMembresiasGrupoAsync(int grupoId); // NUEVO (multigrupo)
    Task<GastoComun> CrearGastoConCuotasTransaccionalAsync(GastoComun gasto, List<CuotaIndividual> cuotas);
    Task<List<GastoComun>> ObtenerGastosPorGrupoAsync(int grupoId);
    Task<GastoComun?> ObtenerGastoDetalleAsync(int gastoId, int grupoId);
    Task<bool> ActualizarGastoAsync(GastoComun gasto);
    Task<bool> ActualizarGastoPersonalAsync(GastoComun gasto, decimal monto);
    Task<bool> TieneCuotasPagadasAsync(int gastoId, int? sinContarUsuarioId = null); // CAMBIO (pagos mixtos)
    Task<bool> EliminarGastoAsync(GastoComun gasto);
    Task<List<CuotaIndividual>> ObtenerCuotasPorGrupoAsync(int grupoId);
    Task<HashSet<int>> GastosConTicketAsync(int grupoId); // NUEVO (mig4)
    Task<string?> ObtenerTicketAsync(int gastoId); // NUEVO (mig4)
    Task GuardarTicketAsync(int gastoId, int usuarioId, string? foto); // NUEVO (mig4): null = quitarla
}
