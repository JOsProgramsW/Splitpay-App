using SplitPay.API.Services;

namespace SplitPay.API.Tests;

// NUEVO (mig3): en un gasto de grupo se puede fijar cuánto paga alguien; el resto se reparte igual entre los demás.
public class MontosPorPersonaTests
{
    private static readonly List<int> Cuatro = new() { 1, 2, 3, 4 };

    [Fact]
    public void Sin_montos_fijados_queda_en_partes_iguales()
    {
        var (montos, error) = ReglasPago.Repartir(100m, Cuatro, null);
        Assert.Null(error);
        Assert.Equal(new List<decimal> { 25m, 25m, 25m, 25m }, montos);
    }

    [Fact]
    public void El_resto_se_reparte_entre_los_que_no_tienen_monto()
    {
        // Cena de $750: Leo (2) paga $150, los $600 restantes entre los otros tres
        var (montos, error) = ReglasPago.Repartir(750m, Cuatro, new Dictionary<int, decimal> { [2] = 150m });
        Assert.Null(error);
        Assert.Equal(new List<decimal> { 200m, 150m, 200m, 200m }, montos);
        Assert.Equal(750m, montos!.Sum());
    }

    [Fact]
    public void El_centavo_sobrante_del_resto_no_se_pierde()
    {
        var (montos, _) = ReglasPago.Repartir(100m, Cuatro, new Dictionary<int, decimal> { [1] = 10m });
        Assert.Equal(100m, montos!.Sum());
        Assert.Equal(10m, montos[0]);
    }

    [Fact]
    public void Si_todos_tienen_monto_deben_sumar_el_total()
    {
        var bien = ReglasPago.Repartir(100m, new List<int> { 1, 2 }, new Dictionary<int, decimal> { [1] = 70m, [2] = 30m });
        Assert.Null(bien.Error);
        Assert.Equal(new List<decimal> { 70m, 30m }, bien.Montos);

        var mal = ReglasPago.Repartir(100m, new List<int> { 1, 2 }, new Dictionary<int, decimal> { [1] = 70m, [2] = 20m });
        Assert.Null(mal.Montos);
        Assert.NotNull(mal.Error);
    }

    [Fact]
    public void Lo_fijado_no_puede_pasar_del_total()
    {
        var (montos, error) = ReglasPago.Repartir(100m, Cuatro, new Dictionary<int, decimal> { [1] = 60m, [2] = 50m });
        Assert.Null(montos);
        Assert.NotNull(error);
    }

    [Fact]
    public void A_los_demas_les_debe_quedar_algo()
    {
        // Lo fijado es exactamente el total pero aún hay gente sin monto: les tocaría $0
        var (montos, error) = ReglasPago.Repartir(100m, Cuatro, new Dictionary<int, decimal> { [1] = 100m });
        Assert.Null(montos);
        Assert.NotNull(error);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    [InlineData(10.555)]
    public void Cada_monto_es_mayor_a_cero_y_con_dos_decimales(double monto)
    {
        var (montos, error) = ReglasPago.Repartir(100m, Cuatro, new Dictionary<int, decimal> { [1] = (decimal)monto });
        Assert.Null(montos);
        Assert.NotNull(error);
    }

    [Fact]
    public void Solo_se_fija_monto_a_quien_esta_en_la_cuenta()
    {
        var (montos, error) = ReglasPago.Repartir(100m, new List<int> { 1, 2 }, new Dictionary<int, decimal> { [3] = 10m });
        Assert.Null(montos);
        Assert.NotNull(error);
    }
}
