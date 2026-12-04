using SplitPay.API.Services;

namespace SplitPay.API.Tests;

// NUEVO (mig3): quién puede cambiar el presupuesto mensual del grupo y con qué montos
public class PresupuestoTests
{
    [Fact]
    public void Admin_puede_definir_y_quitar()
    {
        Assert.Null(ReglasPresupuesto.Validar(esAdmin: true, monto: 1500m));
        Assert.Null(ReglasPresupuesto.Validar(esAdmin: true, monto: null));
    }

    [Fact]
    public void Miembro_no_puede()
    {
        Assert.Contains("admin", ReglasPresupuesto.Validar(esAdmin: false, monto: 1500m));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    public void Monto_cero_o_negativo_se_rechaza(decimal monto)
    {
        Assert.Contains("mayor", ReglasPresupuesto.Validar(esAdmin: true, monto: monto));
    }
}
