using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SplitPay.API.DTOs;
using SplitPay.API.Services;

namespace SplitPay.API.Controllers;

/// <summary>
/// NUEVO (registro de pagos)
///   POST /api/Cuotas/{id}/reportar   el miembro avisa que ya pagó su cuota  → EnRevision
///   POST /api/Cuotas/{id}/aprobar    el admin confirma el pago             → Pagado
///   POST /api/Cuotas/{id}/rechazar   el admin no encontró el pago          → Pendiente
///   GET  /api/Cuotas/revision        pagos por revisar del grupo (solo admin)
/// </summary>
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CuotasController : GrupoControllerBase
{
    private readonly ICuotaService _cuotaService;
    private readonly IGrupoService _grupoService;

    public CuotasController(ICuotaService cuotaService, IGrupoService grupoService)
    {
        _cuotaService = cuotaService;
        _grupoService = grupoService;
    }

    private IActionResult Resultado((bool Exito, string Mensaje, string? Estado) r) =>
        r.Exito
            ? Ok(new { exito = true, mensaje = r.Mensaje, estadoPago = r.Estado })
            : r.Estado == null
                ? NotFound(new { exito = false, mensaje = r.Mensaje })
                : BadRequest(new { exito = false, mensaje = r.Mensaje, estadoPago = r.Estado });

    [HttpPost("{id:int}/reportar")]
    public async Task<IActionResult> Reportar(int id, [FromBody] ReportarPagoDto? dto)
    {
        var usuarioId = ObtenerUsuarioIdDesdeToken();
        var membresia = await _grupoService.ObtenerMembresiaAsync(usuarioId, ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();

        return Resultado(await _cuotaService.ReportarAsync(id, membresia.GrupoId, usuarioId, membresia.Rol == "Admin", dto?.Nota));
    }

    [HttpPost("{id:int}/aprobar")]
    public async Task<IActionResult> Aprobar(int id)
    {
        var membresia = await _grupoService.ObtenerMembresiaAsync(ObtenerUsuarioIdDesdeToken(), ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();
        if (membresia.Rol != "Admin") return SoloAdmin();

        return Resultado(await _cuotaService.AprobarAsync(id, membresia.GrupoId, true));
    }

    [HttpPost("{id:int}/rechazar")]
    public async Task<IActionResult> Rechazar(int id)
    {
        var membresia = await _grupoService.ObtenerMembresiaAsync(ObtenerUsuarioIdDesdeToken(), ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();
        if (membresia.Rol != "Admin") return SoloAdmin();

        return Resultado(await _cuotaService.RechazarAsync(id, membresia.GrupoId, true));
    }

    [HttpGet("revision")]
    public async Task<IActionResult> EnRevision()
    {
        var membresia = await _grupoService.ObtenerMembresiaAsync(ObtenerUsuarioIdDesdeToken(), ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();
        if (membresia.Rol != "Admin") return SoloAdmin();

        return Ok(await _cuotaService.ListarEnRevisionAsync(membresia.GrupoId));
    }
}
