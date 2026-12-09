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

    /// <summary>Lo que una persona aún debe: sus cuotas que no están pagadas.</summary>
    public static decimal Deuda(IEnumerable<(int usuarioId, decimal monto, string estado)> cuotas, int usuarioId)
    {
        return cuotas.Where(c => c.usuarioId == usuarioId && c.estado != "Pagado").Sum(c => c.monto);
    }
}
