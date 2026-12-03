using ClosedXML.Excel;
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

    // NUEVO (mig2): el mismo estado de cuenta como archivo de Excel (.xlsx), con la librería ClosedXML.
    // Ejemplo: GET /api/EstadoCuenta/excel?desde=2026-11-01&hasta=2026-11-30&grupoIds=1
    [HttpGet("excel")]
    public async Task<IActionResult> Excel(
        [FromQuery] DateTime desde,
        [FromQuery] DateTime hasta,
        [FromQuery] List<int>? grupoIds)
    {
        if (desde == default || hasta == default || desde.Date > hasta.Date)
            return BadRequest(new { exito = false, mensaje = "Revisa las fechas del estado de cuenta." });

        var estado = await _estadoCuentaService.GenerarAsync(ObtenerUsuarioIdDesdeToken(), desde, hasta, grupoIds ?? new List<int>());

        using var libro = new XLWorkbook();
        var hoja = libro.Worksheets.Add("Estado de cuenta");
        const string formatoDinero = "$#,##0.00";
        var azul = XLColor.FromHtml("#007AFF");

        hoja.Cell("A1").Value = "Estado de cuenta · SplitPay";
        hoja.Cell("A1").Style.Font.SetBold().Font.SetFontSize(16).Font.SetFontColor(azul);
        hoja.Cell("A2").Value = estado.NombreUsuario;
        hoja.Cell("A3").Value = $"Del {estado.Desde:dd/MM/yyyy} al {estado.Hasta:dd/MM/yyyy}";
        hoja.Range("A2:A3").Style.Font.SetFontColor(XLColor.FromHtml("#6C6C70"));

        // Totales
        var totales = new (string Nombre, decimal Valor)[]
        {
            ("Te tocó pagar", estado.TotalAsignado), ("Ya pagaste", estado.TotalPagado), ("Te falta", estado.TotalPendiente)
        };
        for (int i = 0; i < totales.Length; i++)
        {
            hoja.Cell(5 + i, 1).Value = totales[i].Nombre;
            hoja.Cell(5 + i, 2).Value = totales[i].Valor;
            hoja.Cell(5 + i, 2).Style.NumberFormat.Format = formatoDinero;
            hoja.Cell(5 + i, 1).Style.Font.SetBold();
        }

        // Movimientos
        var fila = 9;
        string[] titulos = { "Grupo", "Fecha", "Concepto", "Total del gasto", "Mi parte", "Estado" };
        for (int c = 0; c < titulos.Length; c++) hoja.Cell(fila, c + 1).Value = titulos[c];
        var encabezado = hoja.Range(fila, 1, fila, titulos.Length);
        encabezado.Style.Font.SetBold().Font.SetFontColor(XLColor.White).Fill.SetBackgroundColor(azul);

        foreach (var grupo in estado.Grupos)
            foreach (var m in grupo.Movimientos)
            {
                fila++;
                hoja.Cell(fila, 1).Value = grupo.NombreGrupo;
                hoja.Cell(fila, 2).Value = m.Fecha;
                hoja.Cell(fila, 2).Style.DateFormat.Format = "dd/MM/yyyy";
                hoja.Cell(fila, 3).Value = m.Concepto;
                hoja.Cell(fila, 4).Value = m.MontoTotalGasto;
                hoja.Cell(fila, 5).Value = m.MiCuota;
                hoja.Range(fila, 4, fila, 5).Style.NumberFormat.Format = formatoDinero;
                hoja.Cell(fila, 6).Value = m.EstadoPago == "EnRevision" ? "En revisión" : m.EstadoPago;
            }
        if (fila == 9) hoja.Cell(10, 1).Value = "Sin movimientos en este periodo.";

        // El ancho se calcula con la tabla (no con el título, que es largo)
        hoja.Columns(1, titulos.Length).AdjustToContents(9, Math.Max(fila, 10));
        hoja.Column(1).Width = Math.Max(hoja.Column(1).Width, 16);

        using var memoria = new MemoryStream();
        libro.SaveAs(memoria);
        var nombre = $"estado-de-cuenta-{estado.Desde:yyyy-MM-dd}-a-{estado.Hasta:yyyy-MM-dd}.xlsx";
        return File(memoria.ToArray(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", nombre);
    }
}
