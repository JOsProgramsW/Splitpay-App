using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SplitPay.API.DTOs;
using SplitPay.API.Services;

namespace SplitPay.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequestDto dto)
    {
        try
        {
            var result = await _authService.RegisterAsync(dto);
            return Ok(result);
        }
        catch (Exception ex)
        {
            return BadRequest(new { exito = false, mensaje = ex.InnerException?.Message ?? ex.Message });
        }
    }

    // NUEVO: la primera vez que alguien entra sin nombre, la app lo pide y lo guarda aquí
    [Authorize]
    [HttpPut("nombre")]
    public async Task<IActionResult> ActualizarNombre([FromBody] ActualizarNombreDto dto)
    {
        try
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier) ?? User.FindFirst("sub");
            var nombre = await _authService.ActualizarNombreAsync(int.Parse(claim!.Value), dto.NombreCompleto);
            return Ok(new { exito = true, nombreCompleto = nombre });
        }
        catch (Exception ex)
        {
            return BadRequest(new { exito = false, mensaje = ex.Message });
        }
    }

    // NUEVO: "Usar otra cuenta" en "¿Cómo te llamas?": borra la cuenta que quedó sin terminar
    [Authorize]
    [HttpDelete("registro-incompleto")]
    public async Task<IActionResult> DescartarRegistroIncompleto()
    {
        try
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier) ?? User.FindFirst("sub");
            await _authService.DescartarRegistroIncompletoAsync(int.Parse(claim!.Value));
            return Ok(new { exito = true });
        }
        catch (Exception ex)
        {
            return BadRequest(new { exito = false, mensaje = ex.Message });
        }
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequestDto dto)
    {
        try
        {
            var result = await _authService.LoginAsync(dto);
            return Ok(result);
        }
        catch (Exception ex)
        {
            return Unauthorized(new { exito = false, mensaje = ex.Message });
        }
    }
}