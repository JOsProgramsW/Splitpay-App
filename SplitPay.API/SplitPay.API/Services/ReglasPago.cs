namespace SplitPay.API.Services;

/// <summary>
/// NUEVO (registro de pagos): reglas de cambio de estado de una cuota, sin base de datos
/// para poder probarlas con pruebas unitarias.
///
///   Pendiente  --reportar (dueño)-->  EnRevision  --aprobar (admin)-->  Pagado
///                                     EnRevision  --rechazar (admin)--> Pendiente
///   Pendiente  --aprobar (admin)-->   Pagado      (pago en efectivo registrado por el admin)
///   Si el admin reporta SU propia cuota, pasa directo a Pagado (no tiene a quién pedir revisión).
/// </summary>
public static class ReglasPago
{
    public const string Pendiente = "Pendiente";
    public const string EnRevision = "EnRevision";
    public const string Pagado = "Pagado";

    public static (string? NuevoEstado, string Mensaje) Reportar(string estadoActual, bool esDueno, bool esAdmin)
    {
        if (!esDueno) return (null, "Solo puedes reportar el pago de tu propia cuota.");
        if (estadoActual == Pagado) return (null, "Esta cuota ya está pagada.");
        if (estadoActual == EnRevision) return (null, "Tu pago ya está en revisión.");
        return esAdmin
            ? (Pagado, "Pago registrado.")
            : (EnRevision, "Pago reportado. El administrador lo revisará.");
    }

    public static (string? NuevoEstado, string Mensaje) Aprobar(string estadoActual, bool esAdmin)
    {
        if (!esAdmin) return (null, "Solo el administrador del grupo puede aprobar pagos.");
        if (estadoActual == Pagado) return (null, "Esta cuota ya está pagada.");
        return (Pagado, "Pago aprobado.");
    }

    public static (string? NuevoEstado, string Mensaje) Rechazar(string estadoActual, bool esAdmin)
    {
        if (!esAdmin) return (null, "Solo el administrador del grupo puede rechazar pagos.");
        if (estadoActual != EnRevision) return (null, "Solo se pueden rechazar pagos que están en revisión.");
        return (Pendiente, "Pago rechazado. La cuota vuelve a quedar pendiente.");
    }

    /// <summary>
    /// Prorrateo equitativo a 2 decimales. El centavo sobrante del redondeo se suma a la primera cuota,
    /// así la suma de las cuotas siempre es exactamente el monto total.
    /// </summary>
    public static List<decimal> Prorratear(decimal montoTotal, int miembros)
    {
        if (miembros <= 0) throw new ArgumentException("Debe haber al menos un miembro.", nameof(miembros));
        decimal cuotaBase = Math.Floor(montoTotal / miembros * 100) / 100;
        decimal residuo = montoTotal - cuotaBase * miembros;
        return Enumerable.Range(0, miembros).Select(i => i == 0 ? cuotaBase + residuo : cuotaBase).ToList();
    }
}
