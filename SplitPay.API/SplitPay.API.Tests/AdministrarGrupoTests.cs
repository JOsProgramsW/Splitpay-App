using SplitPay.API.Services;

namespace SplitPay.API.Tests;

// NUEVO (mig4): salir del grupo, expulsar, pasar la administración y deuda de cada miembro
public class AdministrarGrupoTests
{
    [Fact]
    public void Miembro_puede_salir()
    {
        Assert.Null(ReglasGrupo.ValidarSalida(esPersonal: false, esAdmin: false, totalAdmins: 1, totalMiembros: 3));
    }

    [Fact]
    public void Unico_admin_con_mas_miembros_debe_pasar_la_administracion()
    {
        Assert.Contains("administración", ReglasGrupo.ValidarSalida(false, esAdmin: true, totalAdmins: 1, totalMiembros: 3));
    }

    [Fact]
    public void Admin_solo_en_el_grupo_puede_salir()
    {
        Assert.Null(ReglasGrupo.ValidarSalida(false, esAdmin: true, totalAdmins: 1, totalMiembros: 1));
    }

    [Fact]
    public void De_mis_gastos_no_se_sale()
    {
        Assert.NotNull(ReglasGrupo.ValidarSalida(esPersonal: true, esAdmin: true, totalAdmins: 1, totalMiembros: 1));
    }

    [Fact]
    public void Expulsar_a_un_miembro_si_se_puede()
    {
        Assert.Null(ReglasGrupo.ValidarExpulsion(esPersonal: false, esMismo: false, objetivoEsAdmin: false));
    }

    [Fact]
    public void No_se_expulsa_a_uno_mismo_ni_a_otro_admin()
    {
        Assert.Contains("Salir", ReglasGrupo.ValidarExpulsion(false, esMismo: true, objetivoEsAdmin: false));
        Assert.Contains("administrador", ReglasGrupo.ValidarExpulsion(false, esMismo: false, objetivoEsAdmin: true));
    }

    [Fact]
    public void Transferir_solo_a_otro_miembro()
    {
        Assert.Null(ReglasGrupo.ValidarTransferencia(false, esMismo: false, objetivoEsAdmin: false));
        Assert.NotNull(ReglasGrupo.ValidarTransferencia(false, esMismo: true, objetivoEsAdmin: false));
        Assert.NotNull(ReglasGrupo.ValidarTransferencia(false, esMismo: false, objetivoEsAdmin: true));
        Assert.NotNull(ReglasGrupo.ValidarTransferencia(esPersonal: true, esMismo: false, objetivoEsAdmin: false));
    }

    [Fact]
    public void Deuda_suma_solo_lo_no_pagado_de_esa_persona()
    {
        var cuotas = new List<(int, decimal, string)>
        {
            (1, 100m, "Pendiente"),
            (1, 50m, "EnRevision"),
            (1, 30m, "Pagado"),
            (2, 200m, "Pendiente"),
        };
        Assert.Equal(150m, ReglasGrupo.Deuda(cuotas, 1));
        Assert.Equal(0m, ReglasGrupo.Deuda(cuotas, 3));
    }
}

// NUEVO (mig4): enlaces de invitación que vencen
public class InvitacionesTests
{
    [Theory]
    [InlineData(1)]
    [InlineData(24)]
    [InlineData(168)]
    public void De_una_hora_a_siete_dias_se_puede(int horas)
    {
        Assert.Null(ReglasGrupo.ValidarHoras(horas));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-3)]
    [InlineData(169)]
    public void Fuera_de_rango_se_rechaza(int horas)
    {
        Assert.NotNull(ReglasGrupo.ValidarHoras(horas));
    }

    [Fact]
    public void El_enlace_sirve_hasta_que_vence()
    {
        var vence = new DateTime(2026, 12, 9, 18, 0, 0);
        Assert.True(ReglasGrupo.EnlaceVigente(vence, vence.AddMinutes(-1)));
        Assert.False(ReglasGrupo.EnlaceVigente(vence, vence));
        Assert.False(ReglasGrupo.EnlaceVigente(vence, vence.AddDays(1)));
    }
}
