namespace SplitPay.API.Services;

/// <summary>
/// NUEVO (mig4): para qué es el grupo. La app lo usa como plantilla (ideas de pagos fijos,
/// de gastos y primeros pasos). Solo el admin lo elige; "Mis gastos" no tiene uso.
/// null = no lo eligieron (omitir).
/// </summary>
public static class ReglasUso
{
    public static readonly string[] Validos = { "Roomies", "Viaje", "Evento", "Pareja", "Amigos" };

    /// <returns>null si el cambio es válido; si no, el mensaje para la persona.</returns>
    public static string? Validar(bool esAdmin, bool esPersonal, string? uso)
    {
        if (esPersonal) return "Mis gastos no necesita un uso.";
        if (!esAdmin) return "Solo el admin del grupo puede elegir para qué es.";
        if (uso != null && !Validos.Contains(uso)) return "Elige una de las opciones.";
        return null;
    }
}
