using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;

namespace SplitPay.API.Controllers;

/// <summary>
/// NUEVO (multigrupo): base común para los controladores que trabajan "dentro" de un grupo.
/// La app manda el grupo seleccionado en el header "X-Grupo-Id".
/// Si no llega el header se usa el GrupoId del token (grupo principal), así la app vieja sigue funcionando.
/// </summary>
public abstract class GrupoControllerBase : ControllerBase
{
    protected int ObtenerUsuarioIdDesdeToken()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier) ?? User.FindFirst("sub");
        return int.Parse(claim!.Value);
    }

    protected int ObtenerGrupoIdSolicitado()
    {
        var header = Request.Headers["X-Grupo-Id"].FirstOrDefault();
        if (int.TryParse(header, out var grupoId))
            return grupoId;

        // Sin header ni grupo en el token (usuario sin grupo): 0 = ningún grupo, la membresía no existirá
        var claim = User.FindFirst("GrupoId");
        return claim != null ? int.Parse(claim.Value) : 0;
    }

    protected IActionResult SinAcceso() =>
        StatusCode(403, new { exito = false, mensaje = "No perteneces a este grupo." });

    protected IActionResult SoloAdmin() =>
        StatusCode(403, new { exito = false, mensaje = "Solo el administrador del grupo puede hacer esto." });
}
