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

    /// <summary>NUEVO (mig4): el admin elige para qué es el grupo (null = omitir).</summary>
    [HttpPut("{id:int}/uso")]
    public async Task<IActionResult> Uso(int id, [FromBody] UsoGrupoDto dto)
    {
        try
        {
            await _grupoService.DefinirUsoAsync(ObtenerUsuarioIdDesdeToken(), id, dto.Uso);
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

    /// <summary>NUEVO (damc2): el admin cambia el nombre y la descripción del grupo.</summary>
    [HttpPut("{id:int}")]
    public Task<IActionResult> Actualizar(int id, [FromBody] ActualizarGrupoDto dto) =>
        Ejecutar(() => _grupoService.ActualizarGrupoAsync(ObtenerUsuarioIdDesdeToken(), id, dto));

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

    /// <summary>NUEVO (mig4): crea un enlace (o QR) para unirse que vence en 1 a 168 horas.</summary>
    [HttpPost("{id:int}/invitaciones")]
    public async Task<IActionResult> CrearInvitacion(int id, [FromBody] CrearInvitacionDto dto)
    {
        InvitacionDto? invitacion = null;
        var resultado = await Ejecutar(async () =>
            invitacion = await _grupoService.CrearInvitacionAsync(ObtenerUsuarioIdDesdeToken(), id, dto.Horas));
        return invitacion != null ? Ok(invitacion) : resultado;
    }

    /// <summary>NUEVO (mig4): se une a un grupo con el token de un enlace o QR.</summary>
    [HttpPost("unirse-enlace")]
    public async Task<IActionResult> UnirseEnlace([FromBody] UnirseEnlaceDto dto)
    {
        MiGrupoDto? grupo = null;
        var resultado = await Ejecutar(async () =>
            grupo = await _grupoService.UnirsePorEnlaceAsync(ObtenerUsuarioIdDesdeToken(), dto.Token));
        return grupo != null ? Ok(grupo) : resultado;
    }

    /// <summary>NUEVO (damc2): la persona sale del grupo.</summary>
    [HttpPost("{id:int}/salir")]
    public Task<IActionResult> Salir(int id) =>
        Ejecutar(() => _grupoService.SalirGrupoAsync(ObtenerUsuarioIdDesdeToken(), id));

    /// <summary>NUEVO (damc2): el admin saca a un miembro.</summary>
    [HttpDelete("{id:int}/miembros/{miembroId:int}")]
    public Task<IActionResult> ExpulsarMiembro(int id, int miembroId) =>
        Ejecutar(() => _grupoService.ExpulsarMiembroAsync(ObtenerUsuarioIdDesdeToken(), id, miembroId));

    /// <summary>NUEVO (damc2): el admin le pasa la administración a otro miembro.</summary>
    [HttpPut("{id:int}/transferir-administracion")]
    public Task<IActionResult> TransferirAdministracion(int id, [FromBody] TransferirAdministracionDto dto) =>
        Ejecutar(() => _grupoService.TransferirAdministracionAsync(ObtenerUsuarioIdDesdeToken(), id, dto.NuevoAdminId));

    // NUEVO (mig4): corre la acción y convierte los errores en 403 o 400 con su mensaje
    private async Task<IActionResult> Ejecutar(Func<Task> accion)
    {
        try
        {
            await accion();
            return NoContent();
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { exito = false, mensaje = ex.Message });
        }
        catch (Exception ex) when (ex is InvalidOperationException or ArgumentException)
        {
            return BadRequest(new { exito = false, mensaje = ex.Message });
        }
    }
}
