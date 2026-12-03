using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SplitPay.API.DTOs;
using SplitPay.API.Services;

namespace SplitPay.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
// CAMBIO (multigrupo): hereda de GrupoControllerBase. El grupo llega en el header X-Grupo-Id
// y el rol Admin se valida contra la membresía de ESE grupo (antes era [Authorize(Roles = "Admin")]).
public class GastosController : GrupoControllerBase
{
    private readonly IGastoService _gastoService;
    private readonly IGrupoService _grupoService;
    private readonly IRecurrenteService _recurrenteService;

    public GastosController(IGastoService gastoService, IGrupoService grupoService, IRecurrenteService recurrenteService)
    {
        _gastoService = gastoService;
        _grupoService = grupoService;
        _recurrenteService = recurrenteService;
    }

    [HttpGet]
    public async Task<IActionResult> ListarGastos([FromQuery] string? estado = null)
    {
        var membresia = await _grupoService.ObtenerMembresiaAsync(ObtenerUsuarioIdDesdeToken(), ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();

        // NUEVO: antes de listar se generan los pagos periódicos que ya vencieron
        await _recurrenteService.GenerarGastosPendientesAsync(membresia.GrupoId);

        var gastos = await _gastoService.ListarGastosGrupoAsync(membresia.GrupoId, estado);
        return Ok(gastos);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> ObtenerDetalle(int id)
    {
        var membresia = await _grupoService.ObtenerMembresiaAsync(ObtenerUsuarioIdDesdeToken(), ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();

        var gasto = await _gastoService.ObtenerDetalleGastoAsync(id, membresia.GrupoId);
        if (gasto == null)
            return NotFound(new { exito = false, mensaje = "Gasto no encontrado en tu grupo." });

        return Ok(gasto);
    }

    [HttpPost]
    public async Task<IActionResult> CrearGasto([FromBody] CreateGastoDto dto)
    {
        var usuarioId = ObtenerUsuarioIdDesdeToken();
        var membresia = await _grupoService.ObtenerMembresiaAsync(usuarioId, ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();
        if (membresia.Rol != "Admin") return SoloAdmin();

        GastoResponseDto creado;
        try
        {
            creado = await _gastoService.CrearGastoConProrrateoAsync(membresia.GrupoId, usuarioId, dto);
        }
        catch (ArgumentException ex) // NUEVO (pagos mixtos): "Pagó" o "Entre" con alguien que no es del grupo
        {
            return BadRequest(new { exito = false, mensaje = ex.Message });
        }
        return CreatedAtAction(nameof(ObtenerDetalle), new { id = creado.GastoId }, creado);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> ActualizarGasto(int id, [FromBody] UpdateGastoDto dto)
    {
        var membresia = await _grupoService.ObtenerMembresiaAsync(ObtenerUsuarioIdDesdeToken(), ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();
        if (membresia.Rol != "Admin") return SoloAdmin();

        var actualizado = await _gastoService.ActualizarGastoAsync(id, membresia.GrupoId, dto);
        if (!actualizado)
            return NotFound(new { exito = false, mensaje = "Gasto no encontrado." });

        return Ok(new { exito = true, mensaje = "Gasto actualizado correctamente." });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> EliminarGasto(int id)
    {
        var membresia = await _grupoService.ObtenerMembresiaAsync(ObtenerUsuarioIdDesdeToken(), ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();
        if (membresia.Rol != "Admin") return SoloAdmin();

        var (exito, mensaje) = await _gastoService.EliminarGastoAsync(id, membresia.GrupoId);
        if (!exito)
            return BadRequest(new { exito = false, mensaje, codigoEstado = 400 });

        return Ok(new { exito = true, mensaje });
    }
}
