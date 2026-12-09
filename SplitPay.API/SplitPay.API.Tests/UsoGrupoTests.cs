using SplitPay.API.Services;

namespace SplitPay.API.Tests;

// NUEVO (mig4): quién puede elegir para qué es el grupo y con qué valores
public class UsoGrupoTests
{
    [Theory]
    [InlineData("Roomies")]
    [InlineData("Viaje")]
    [InlineData("Evento")]
    [InlineData("Pareja")]
    [InlineData("Amigos")]
    [InlineData(null)]
    public void Admin_puede_elegir_u_omitir(string? uso)
    {
        Assert.Null(ReglasUso.Validar(esAdmin: true, esPersonal: false, uso: uso));
    }

    [Fact]
    public void Miembro_no_puede()
    {
        Assert.Contains("admin", ReglasUso.Validar(esAdmin: false, esPersonal: false, uso: "Viaje"));
    }

    [Fact]
    public void Valor_desconocido_se_rechaza()
    {
        Assert.Contains("opciones", ReglasUso.Validar(esAdmin: true, esPersonal: false, uso: "Oficina"));
    }

    [Fact]
    public void Mis_gastos_no_tiene_uso()
    {
        Assert.Contains("Mis gastos", ReglasUso.Validar(esAdmin: true, esPersonal: true, uso: "Viaje"));
    }
}
