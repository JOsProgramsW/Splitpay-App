using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SplitPay.API.DTOs;
using SplitPay.API.Services;

namespace SplitPay.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class GruposController : GrupoControllerBase
{
    private readonly IGastoService _gastoService;
    private readonly IGrupoService _grupoService;
    private readonly IRecurrenteService _recurrenteService;

    public GruposController(IGastoService gastoService, IGrupoService grupoService, IRecurrenteService recurrenteService)
    {
        _gastoService = gastoService;
        _grupoService = grupoService;
        _recurrenteService = recurrenteService;
    }

    [HttpGet("resumen")]
    public async Task<IActionResult> ObtenerResumen()
    {
        var usuarioId = ObtenerUsuarioIdDesdeToken();
        var membresia = await _grupoService.ObtenerMembresiaAsync(usuarioId, ObtenerGrupoIdSolicitado());
        if (membresia == null) return SinAcceso();

        await _recurrenteService.GenerarGastosPendientesAsync(membresia.GrupoId); // NUEVO

        var resumen = await _gastoService.ObtenerResumenGrupoAsync(membresia.GrupoId, usuarioId);
        return Ok(resumen);
    }

    // ===== NUEVO (multigrupo) =====

    /// <summary>Lista todos los grupos del usuario con su rol y deuda en cada uno.</summary>
    [HttpGet("mis-grupos")]
    public async Task<IActionResult> MisGrupos()
    {
        var grupos = await _grupoService.ListarMisGruposAsync(ObtenerUsuarioIdDesdeToken());
        return Ok(grupos);
    }

    /// <summary>Crea un grupo nuevo; el usuario queda como Admin.</summary>
    [HttpPost]
    public async Task<IActionResult> CrearGrupo([FromBody] CrearGrupoDto dto)
    {
        var grupo = await _grupoService.CrearGrupoAsync(ObtenerUsuarioIdDesdeToken(), dto);
        return Ok(grupo);
    }

    /// <summary>NUEVO (mig2, sin grupo): abre "Mis gastos" (lo crea la primera vez).</summary>
    [HttpPost("personal")]
    public async Task<IActionResult> Personal()
    {
        return Ok(await _grupoService.ObtenerOCrearPersonalAsync(ObtenerUsuarioIdDesdeToken()));
    }

    /// <summary>NUEVO (mig3): define o quita el presupuesto mensual del grupo (solo el admin).</summary>
    [HttpPut("{id:int}/presupuesto")]
    public async Task<IActionResult> Presupuesto(int id, [FromBody] PresupuestoDto dto)
    {
        try
        {
            await _grupoService.DefinirPresupuestoAsync(ObtenerUsuarioIdDesdeToken(), id, dto.Monto);
            return NoContent();
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { exito = false, mensaje = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { exito = false, mensaje = ex.Message });
        }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Actualizar(int id, [FromBody] ActualizarGrupoDto dto)
    {
        try
        {
            await _grupoService.ActualizarGrupoAsync(
                ObtenerUsuarioIdDesdeToken(), id, dto);

            return NoContent();
        }
        catch (UnauthorizedAccessException ex)
        {
        return StatusCode(403, new { exito = false, mensaje = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { exito = false, mensaje = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { exito = false, mensaje = ex.Message });
        }
    }

    /// <summary>Se une a un grupo existente con su código de invitación.</summary>
    [HttpPost("unirse")]
    public async Task<IActionResult> Unirse([FromBody] UnirseGrupoDto dto)
    {
        try
        {
            var grupo = await _grupoService.UnirseGrupoAsync(ObtenerUsuarioIdDesdeToken(), dto);
            return Ok(grupo);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { exito = false, mensaje = ex.Message });
        }
    }

    [HttpPost("{id:int}/salir")]
    public async Task<IActionResult> Salir(int id)
    {
        try
        {
         await _grupoService.SalirGrupoAsync(ObtenerUsuarioIdDesdeToken(), id);
         return NoContent();
        }
        catch (UnauthorizedAccessException ex)
        {
        return StatusCode(403, new { exito = false, mensaje = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
        return BadRequest(new { exito = false, mensaje = ex.Message });
        }
    }

    [HttpDelete("{id:int}/miembros/{miembroId:int}")]
    public async Task<IActionResult> ExpulsarMiembro(int id, int miembroId)
    {
        try
        {
        await _grupoService.ExpulsarMiembroAsync(
            ObtenerUsuarioIdDesdeToken(), id, miembroId);

        return NoContent();
        }
        catch (UnauthorizedAccessException ex)
        {
        return StatusCode(403, new { exito = false, mensaje = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
        return BadRequest(new { exito = false, mensaje = ex.Message });
        }
    }

    [HttpPut("{id:int}/transferir-administracion")]
    public async Task<IActionResult> TransferirAdministracion(
    int id, [FromBody] TransferirAdministracionDto dto)
    {
        try
        {
        await _grupoService.TransferirAdministracionAsync(
            ObtenerUsuarioIdDesdeToken(), id, dto.NuevoAdminId);

        return NoContent();
        }
        catch (UnauthorizedAccessException ex)
        {
        return StatusCode(403, new { exito = false, mensaje = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
        return BadRequest(new { exito = false, mensaje = ex.Message });
        }
    }
}
