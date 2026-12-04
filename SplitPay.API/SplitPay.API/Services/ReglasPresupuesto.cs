namespace SplitPay.API.Services;

/// <summary>
/// NUEVO (mig3): reglas del presupuesto mensual del grupo.
/// Solo el admin lo cambia (en "Mis gastos" la persona siempre es admin) y el monto debe ser mayor que 0.
/// null quita el presupuesto.
/// </summary>
public static class ReglasPresupuesto
{
    /// <returns>null si el cambio es válido; si no, el mensaje para la persona.</returns>
    public static string? Validar(bool esAdmin, decimal? monto)
    {
        if (!esAdmin) return "Solo el admin del grupo puede cambiar el presupuesto.";
        if (monto is <= 0) return "El presupuesto debe ser mayor que $0.";
        return null;
    }
}
