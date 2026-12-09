using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SplitPay.API.DTOs;
using SplitPay.API.Services;

namespace SplitPay.API.Controllers;

// NUEVO (pagos periódicos)
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class RecurrentesController : GrupoControllerBase
{
    private readonly IRecurrenteService _recurrenteService;
    private readonly IGrupoService _grupoService;

    public RecurrentesController(IRecurrenteService recurrenteService, IGrupoService grupoService)
    {
        _recurrenteService = recurrenteService;
        _grupoService = grupoService;
    }

    [HttpGet]
    public async Task<IActionResult> Listar()
    {
        var membresia = await _grupoService.ObtenerMembresiaAsync(ObtenerUsuarioIdDesdeToken(), ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();

        return Ok(await _recurrenteService.ListarAsync(membresia.GrupoId));
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] CrearRecurrenteDto dto)
    {
        var usuarioId = ObtenerUsuarioIdDesdeToken();
        var membresia = await _grupoService.ObtenerMembresiaAsync(usuarioId, ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();
        if (membresia.Rol != "Admin") return SoloAdmin();

        var creado = await _recurrenteService.CrearAsync(membresia.GrupoId, usuarioId, dto);
        return Ok(creado);
    }

    /// <summary>Pausa (Activo=false) o reanuda (Activo=true) un pago periódico.</summary>
    [HttpPut("{id:int}/estado")]
    public async Task<IActionResult> CambiarEstado(int id, [FromBody] CambiarEstadoRecurrenteDto dto)
    {
        var membresia = await _grupoService.ObtenerMembresiaAsync(ObtenerUsuarioIdDesdeToken(), ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();
        if (membresia.Rol != "Admin") return SoloAdmin();

        if (!await _recurrenteService.CambiarEstadoAsync(id, membresia.GrupoId, dto.Activo))
            return NotFound(new { exito = false, mensaje = "Pago periódico no encontrado." });

        return Ok(new { exito = true, mensaje = dto.Activo ? "Pago periódico reanudado." : "Pago periódico pausado." });
    }

    [HttpPost("{id:int}/registrar-pago")]
    public async Task<IActionResult> RegistrarPago(int id, [FromBody] RegistrarRecurrenteDto dto)
    {
        var usuarioId = ObtenerUsuarioIdDesdeToken();
        var membresia = await _grupoService.ObtenerMembresiaAsync(usuarioId, ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();
        try
        {
            var gasto = await _recurrenteService.RegistrarPagoAsync(id, membresia.GrupoId, usuarioId, dto.FechaPrevista!.Value);
            return gasto == null ? NotFound(new { mensaje = "Pago periódico no disponible." }) : Ok(gasto);
        }
        catch (InvalidOperationException ex) { return Conflict(new { mensaje = ex.Message }); }
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var membresia = await _grupoService.ObtenerMembresiaAsync(ObtenerUsuarioIdDesdeToken(), ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();
        if (membresia.Rol != "Admin") return SoloAdmin();

        if (!await _recurrenteService.EliminarAsync(id, membresia.GrupoId))
            return NotFound(new { exito = false, mensaje = "Pago periódico no encontrado." });

        return Ok(new { exito = true, mensaje = "Pago periódico eliminado. Los gastos ya generados se conservan." });
    }
}
