using SplitPay.API.Services;

namespace SplitPay.API.Tests;

// Pruebas del reparto de un gasto entre miembros y del cálculo de la siguiente fecha de un pago periódico
public class ProrrateoYFechasTests
{
    [Theory]
    [InlineData(100, 3)]      // 33.34 + 33.33 + 33.33
    [InlineData(9000, 2)]
    [InlineData(0.05, 3)]     // 0.03 + 0.01 + 0.01
    [InlineData(1234.56, 7)]
    public void La_suma_de_las_cuotas_es_exactamente_el_total(decimal total, int miembros)
    {
        var cuotas = ReglasPago.Prorratear(total, miembros);

        Assert.Equal(miembros, cuotas.Count);
        Assert.Equal(total, cuotas.Sum());
    }

    [Fact]
    public void El_centavo_sobrante_se_suma_a_la_primera_cuota()
    {
        var cuotas = ReglasPago.Prorratear(100m, 3);

        Assert.Equal(new[] { 33.34m, 33.33m, 33.33m }, cuotas);
    }

    [Fact]
    public void Todas_las_cuotas_tienen_maximo_dos_decimales()
    {
        var cuotas = ReglasPago.Prorratear(1000m, 6);

        Assert.All(cuotas, c => Assert.Equal(c, Math.Round(c, 2)));
    }

    [Fact]
    public void Sin_miembros_lanza_error()
    {
        Assert.Throws<ArgumentException>(() => ReglasPago.Prorratear(100m, 0));
    }

    [Theory]
    [InlineData("Semanal", "2026-01-01", "2026-01-08")]
    [InlineData("Quincenal", "2026-01-01", "2026-01-16")]
    [InlineData("Mensual", "2026-01-15", "2026-02-15")]
    [InlineData("Mensual", "2026-01-31", "2026-02-28")] // febrero no tiene 31: se queda en el último día
    [InlineData("Mensual", "2026-12-10", "2027-01-10")] // cambio de año
    public void Siguiente_fecha_segun_la_frecuencia(string frecuencia, string desde, string esperada)
    {
        var siguiente = RecurrenteService.CalcularSiguienteFecha(DateTime.Parse(desde), frecuencia);

        Assert.Equal(DateTime.Parse(esperada), siguiente);
    }
}
