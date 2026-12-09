namespace SplitPay.API.Services;

/// <summary>
/// NUEVO (mig4): reglas para salir de un grupo, expulsar a alguien y pasar la administración.
/// Cada método regresa null si se puede; si no, el mensaje para la persona.
/// </summary>
public static class ReglasGrupo
{
    /// <summary>
    /// El único admin no puede salir si quedan otros miembros: primero pasa la administración.
    /// Si está solo en el grupo, sí puede salir.
    /// </summary>
    public static string? ValidarSalida(bool esPersonal, bool esAdmin, int totalAdmins, int totalMiembros)
    {
        if (esPersonal) return "No puedes salir de Mis gastos.";
        if (esAdmin && totalAdmins <= 1 && totalMiembros > 1)
            return "Antes de salir, pasa la administración a otro miembro.";
        return null;
    }

    public static string? ValidarExpulsion(bool esPersonal, bool esMismo, bool objetivoEsAdmin)
    {
        if (esPersonal) return "En Mis gastos no hay otros miembros.";
        if (esMismo) return "Para irte del grupo usa \"Salir del grupo\".";
        if (objetivoEsAdmin) return "No puedes expulsar a otro administrador.";
        return null;
    }

    public static string? ValidarTransferencia(bool esPersonal, bool esMismo, bool objetivoEsAdmin)
    {
        if (esPersonal) return "Mis gastos no se puede pasar a otra persona.";
        if (esMismo) return "Ya eres el administrador.";
        if (objetivoEsAdmin) return "Esa persona ya es administradora.";
        return null;
    }

    public const int HorasMaximas = 168; // NUEVO (mig4): un enlace dura como máximo 7 días

    /// <summary>NUEVO (mig4): cuánto puede durar un enlace de invitación.</summary>
    public static string? ValidarHoras(int horas)
    {
        if (horas < 1) return "El enlace debe durar al menos 1 hora.";
        if (horas > HorasMaximas) return "El enlace puede durar como máximo 7 días.";
        return null;
    }

    /// <summary>NUEVO (mig4): un enlace sirve hasta su fecha de vencimiento.</summary>
    public static bool EnlaceVigente(DateTime fechaExpira, DateTime ahora) => ahora < fechaExpira;

    /// <summary>Lo que una persona aún debe: sus cuotas que no están pagadas.</summary>
    public static decimal Deuda(IEnumerable<(int usuarioId, decimal monto, string estado)> cuotas, int usuarioId)
    {
        return cuotas.Where(c => c.usuarioId == usuarioId && c.estado != "Pagado").Sum(c => c.monto);
    }

    /// <summary>
    /// NUEVO (mig4): quién le debe a quién. Cada cuota sin pagar es una deuda de su dueño con quien
    /// pagó el gasto (el cobrador). La parte de quien pagó no cuenta: no se debe a sí mismo.
    /// Devuelve, para un usuario, a quién le debe y quién le debe a él, sumado por persona.
    /// </summary>
    public static (List<(int UsuarioId, decimal Monto)> Debes, List<(int UsuarioId, decimal Monto)> TeDeben) Saldos(
        IEnumerable<(int deudorId, int cobradorId, decimal monto, string estado)> cuotas, int usuarioId)
    {
        var pendientes = cuotas.Where(c => c.estado != "Pagado" && c.deudorId != c.cobradorId).ToList();
        var debes = pendientes.Where(c => c.deudorId == usuarioId)
            .GroupBy(c => c.cobradorId)
            .Select(g => (g.Key, g.Sum(c => c.monto)))
            .OrderByDescending(x => x.Item2).ToList();
        var teDeben = pendientes.Where(c => c.cobradorId == usuarioId)
            .GroupBy(c => c.deudorId)
            .Select(g => (g.Key, g.Sum(c => c.monto)))
            .OrderByDescending(x => x.Item2).ToList();
        return (debes, teDeben);
    }

    /// <summary>
    /// NUEVO (mig4): la cuenta neta con cada persona. Si Beto te debe $300 y tú le debes $30,
    /// queda una sola línea: Beto te debe $270. Positivo = esa persona te debe; negativo = tú le debes.
    /// </summary>
    public static List<(int UsuarioId, decimal Monto)> Cuentas(
        IEnumerable<(int deudorId, int cobradorId, decimal monto, string estado)> cuotas, int usuarioId)
    {
        var (debes, teDeben) = Saldos(cuotas, usuarioId);
        return teDeben.Select(x => (x.UsuarioId, x.Monto))
            .Concat(debes.Select(x => (x.UsuarioId, -x.Monto)))
            .GroupBy(x => x.UsuarioId)
            .Select(g => (g.Key, g.Sum(x => x.Item2)))
            .Where(x => x.Item2 != 0)
            .OrderByDescending(x => Math.Abs(x.Item2)).ToList();
    }
}
