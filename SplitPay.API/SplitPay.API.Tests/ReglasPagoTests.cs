using SplitPay.API.Services;

namespace SplitPay.API.Tests;

// Pruebas del flujo de pagos: Pendiente -> EnRevision -> Pagado (o de vuelta a Pendiente)
public class ReglasPagoTests
{
    // ---------- Reportar (lo hace el dueño de la cuota) ----------

    [Fact]
    public void Miembro_reporta_su_cuota_pendiente_queda_en_revision()
    {
        var (estado, _) = ReglasPago.Reportar("Pendiente", esDueno: true, esRevisor: false);
        Assert.Equal("EnRevision", estado);
    }

    [Fact]
    public void Admin_reporta_su_propia_cuota_queda_pagada_directo()
    {
        var (estado, _) = ReglasPago.Reportar("Pendiente", esDueno: true, esRevisor: true);
        Assert.Equal("Pagado", estado);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void Nadie_puede_reportar_la_cuota_de_otro(bool esAdmin)
    {
        var (estado, mensaje) = ReglasPago.Reportar("Pendiente", esDueno: false, esRevisor: esAdmin);
        Assert.Null(estado);
        Assert.Contains("propia", mensaje);
    }

    [Theory]
    [InlineData("EnRevision")]
    [InlineData("Pagado")]
    public void No_se_reporta_dos_veces(string estadoActual)
    {
        var (estado, _) = ReglasPago.Reportar(estadoActual, esDueno: true, esRevisor: false);
        Assert.Null(estado);
    }

    // ---------- Aprobar (solo admin) ----------

    [Theory]
    [InlineData("EnRevision")]
    [InlineData("Pendiente")] // pago en efectivo que registra el admin
    public void Admin_aprueba_y_queda_pagado(string estadoActual)
    {
        var (estado, _) = ReglasPago.Aprobar(estadoActual, esRevisor: true);
        Assert.Equal("Pagado", estado);
    }

    [Fact]
    public void Miembro_no_puede_aprobar()
    {
        var (estado, _) = ReglasPago.Aprobar("EnRevision", esRevisor: false);
        Assert.Null(estado);
    }

    [Fact]
    public void No_se_aprueba_una_cuota_ya_pagada()
    {
        var (estado, _) = ReglasPago.Aprobar("Pagado", esRevisor: true);
        Assert.Null(estado);
    }

    // ---------- Rechazar (solo admin y solo si está en revisión) ----------

    [Fact]
    public void Admin_rechaza_y_vuelve_a_pendiente()
    {
        var (estado, _) = ReglasPago.Rechazar("EnRevision", esRevisor: true);
        Assert.Equal("Pendiente", estado);
    }

    [Theory]
    [InlineData("Pendiente")]
    [InlineData("Pagado")]
    public void Solo_se_rechaza_lo_que_esta_en_revision(string estadoActual)
    {
        var (estado, _) = ReglasPago.Rechazar(estadoActual, esRevisor: true);
        Assert.Null(estado);
    }

    [Fact]
    public void Miembro_no_puede_rechazar()
    {
        var (estado, _) = ReglasPago.Rechazar("EnRevision", esRevisor: false);
        Assert.Null(estado);
    }
}
