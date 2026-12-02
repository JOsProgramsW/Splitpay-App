using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SplitPay.API.Services;

namespace SplitPay.API.Controllers;

// NUEVO (estado de cuenta)
// Ejemplo: GET /api/EstadoCuenta?desde=2026-11-01&hasta=2026-11-30&grupoIds=1&grupoIds=3
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class EstadoCuentaController : GrupoControllerBase
{
    private readonly IEstadoCuentaService _estadoCuentaService;
    private readonly IRecurrenteService _recurrenteService;

    public EstadoCuentaController(IEstadoCuentaService estadoCuentaService, IRecurrenteService recurrenteService)
    {
        _estadoCuentaService = estadoCuentaService;
        _recurrenteService = recurrenteService;
    }

    [HttpGet]
    public async Task<IActionResult> Generar(
        [FromQuery] DateTime desde,
        [FromQuery] DateTime hasta,
        [FromQuery] List<int>? grupoIds)
    {
        if (desde == default || hasta == default)
            return BadRequest(new { exito = false, mensaje = "Debes indicar las fechas 'desde' y 'hasta'." });

        if (desde.Date > hasta.Date)
            return BadRequest(new { exito = false, mensaje = "La fecha 'desde' no puede ser mayor que 'hasta'." });

        var ids = grupoIds ?? new List<int>();
        foreach (var id in ids)
            await _recurrenteService.GenerarGastosPendientesAsync(id);

        var estado = await _estadoCuentaService.GenerarAsync(ObtenerUsuarioIdDesdeToken(), desde, hasta, ids);
        return Ok(estado);
    }
}
