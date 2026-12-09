using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SplitPay.API.DTOs;
using SplitPay.API.Services;

namespace SplitPay.API.Controllers;

/// <summary>
/// NUEVO (registro de pagos)
///   POST /api/Cuotas/{id}/reportar   el miembro avisa que ya pagó su cuota  → EnRevision
///   POST /api/Cuotas/{id}/aprobar    quien cobra confirma el pago          → Pagado
///   POST /api/Cuotas/{id}/rechazar   quien cobra no encontró el pago       → Pendiente
///   GET  /api/Cuotas/revision        pagos que me toca revisar
/// CAMBIO (pagos mixtos): "quien cobra" es el admin, o el miembro que pagó la cuenta del gasto.
/// La regla se revisa en CuotaService (ReglasPago.EsRevisor), ya no aquí con el rol.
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

        return Resultado(await _cuotaService.ReportarAsync(id, membresia.GrupoId, usuarioId, membresia.Rol == "Admin", dto?.Nota, dto?.Comprobante));
    }

    // NUEVO (mig2): GET /api/Cuotas/{id}/comprobante  → { comprobante: "data:image/jpeg;base64,..." }
    [HttpGet("{id:int}/comprobante")]
    public async Task<IActionResult> Comprobante(int id)
    {
        var usuarioId = ObtenerUsuarioIdDesdeToken();
        var membresia = await _grupoService.ObtenerMembresiaAsync(usuarioId, ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();

        var foto = await _cuotaService.ObtenerComprobanteAsync(id, membresia.GrupoId, usuarioId, membresia.Rol == "Admin");
        return foto == null ? NotFound(new { exito = false, mensaje = "Este pago no tiene comprobante." }) : Ok(new { comprobante = foto });
    }

    [HttpPost("{id:int}/aprobar")]
    public async Task<IActionResult> Aprobar(int id)
    {
        var usuarioId = ObtenerUsuarioIdDesdeToken();
        var membresia = await _grupoService.ObtenerMembresiaAsync(usuarioId, ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();

        return Resultado(await _cuotaService.AprobarAsync(id, membresia.GrupoId, usuarioId, membresia.Rol == "Admin"));
    }

    // NUEVO (mig4): "Ya me pagó" con una persona: deja en ceros lo que había entre los dos
    [HttpPost("saldar/{otroId:int}")]
    public async Task<IActionResult> Saldar(int otroId)
    {
        var usuarioId = ObtenerUsuarioIdDesdeToken();
        var membresia = await _grupoService.ObtenerMembresiaAsync(usuarioId, ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();

        return Resultado(await _cuotaService.SaldarAsync(membresia.GrupoId, usuarioId, otroId));
    }

    [HttpPost("{id:int}/rechazar")]
    public async Task<IActionResult> Rechazar(int id)
    {
        var usuarioId = ObtenerUsuarioIdDesdeToken();
        var membresia = await _grupoService.ObtenerMembresiaAsync(usuarioId, ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();

        return Resultado(await _cuotaService.RechazarAsync(id, membresia.GrupoId, usuarioId, membresia.Rol == "Admin"));
    }

    [HttpGet("revision")]
    public async Task<IActionResult> EnRevision()
    {
        var usuarioId = ObtenerUsuarioIdDesdeToken();
        var membresia = await _grupoService.ObtenerMembresiaAsync(usuarioId, ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();

        return Ok(await _cuotaService.ListarEnRevisionAsync(membresia.GrupoId, usuarioId, membresia.Rol == "Admin"));
    }
}
