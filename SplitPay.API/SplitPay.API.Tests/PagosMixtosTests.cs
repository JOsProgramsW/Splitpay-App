using SplitPay.API.Services;

namespace SplitPay.API.Tests;

// NUEVO (pagos mixtos): un miembro paga la cuenta del restaurante y los demás le pagan a él.
public class PagosMixtosTests
{
    // Grupo de ejemplo con 4 miembros (ids 1, 2, 3 y 4). El 1 es el admin.
    private static readonly List<int> Grupo = new() { 1, 2, 3, 4 };

    // ---------- ¿Quién revisa los pagos? ----------

    [Fact]
    public void Gasto_del_grupo_lo_revisa_el_admin()
    {
        Assert.True(ReglasPago.EsRevisor(usuarioId: 1, esAdmin: true, pagadoPorId: null));
        Assert.False(ReglasPago.EsRevisor(usuarioId: 2, esAdmin: false, pagadoPorId: null));
    }

    [Fact]
    public void Gasto_que_pago_un_miembro_lo_revisa_ese_miembro()
    {
        Assert.True(ReglasPago.EsRevisor(usuarioId: 3, esAdmin: false, pagadoPorId: 3));
    }

    [Fact]
    public void El_admin_no_aprueba_un_gasto_que_pago_otro_miembro()
    {
        // El dinero le llega a quien pagó la cuenta, no al admin
        Assert.False(ReglasPago.EsRevisor(usuarioId: 1, esAdmin: true, pagadoPorId: 3));
    }

    [Fact]
    public void Quien_pago_puede_marcar_ya_me_pago()
    {
        // "Ya me pagó" = aprobar una cuota pendiente
        var esRevisor = ReglasPago.EsRevisor(usuarioId: 3, esAdmin: false, pagadoPorId: 3);
        var (estado, _) = ReglasPago.Aprobar("Pendiente", esRevisor);
        Assert.Equal("Pagado", estado);
    }

    // ---------- "Pagó" y "Entre" ----------

    [Fact]
    public void Sin_elegir_a_nadie_se_divide_entre_todos()
    {
        var (participantes, error) = ReglasPago.ValidarReparto(Grupo, pagadoPorId: null, participantesIds: null);
        Assert.Null(error);
        Assert.Equal(Grupo, participantes);
    }

    [Fact]
    public void Se_divide_solo_entre_los_elegidos_sin_repetir()
    {
        var (participantes, _) = ReglasPago.ValidarReparto(Grupo, pagadoPorId: 2, participantesIds: new() { 4, 2, 2 });
        Assert.Equal(new List<int> { 2, 4 }, participantes);
    }

    [Fact]
    public void Quien_pago_no_tiene_que_estar_en_entre()
    {
        // Ejemplo: pagó la cuenta pero no comió
        var (participantes, error) = ReglasPago.ValidarReparto(Grupo, pagadoPorId: 1, participantesIds: new() { 2, 3 });
        Assert.Null(error);
        Assert.Equal(new List<int> { 2, 3 }, participantes);
    }

    [Fact]
    public void Quien_pago_debe_ser_del_grupo()
    {
        var (participantes, error) = ReglasPago.ValidarReparto(Grupo, pagadoPorId: 99, participantesIds: null);
        Assert.Null(participantes);
        Assert.NotNull(error);
    }

    [Fact]
    public void No_se_divide_con_alguien_de_fuera_del_grupo()
    {
        var (participantes, error) = ReglasPago.ValidarReparto(Grupo, pagadoPorId: null, participantesIds: new() { 2, 99 });
        Assert.Null(participantes);
        Assert.NotNull(error);
    }

    [Fact]
    public void Cuenta_de_restaurante_entre_tres_suma_exacto()
    {
        var (participantes, _) = ReglasPago.ValidarReparto(Grupo, pagadoPorId: 2, participantesIds: new() { 2, 3, 4 });
        var montos = ReglasPago.Prorratear(1000m, participantes!.Count);
        Assert.Equal(3, montos.Count);
        Assert.Equal(1000m, montos.Sum());
    }
}
