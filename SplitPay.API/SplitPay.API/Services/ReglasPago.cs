namespace SplitPay.API.Services;

/// <summary>
/// NUEVO (registro de pagos): reglas de cambio de estado de una cuota, sin base de datos
/// para poder probarlas con pruebas unitarias.
///
///   Pendiente  --reportar (dueño)-->   EnRevision  --aprobar (revisor)-->  Pagado
///                                      EnRevision  --rechazar (revisor)--> Pendiente
///   Pendiente  --aprobar (revisor)-->  Pagado      (pago en efectivo / "Ya me pagó")
///   Si el revisor reporta SU propia cuota, pasa directo a Pagado (no tiene a quién pedir revisión).
///
/// CAMBIO (pagos mixtos): el "revisor" es quien cobra el gasto.
///   - Gasto normal (lo cobra el grupo): el revisor es el admin.
///   - Gasto que pagó un miembro (restaurante): el revisor es ese miembro, porque el dinero le llega a él.
/// </summary>
public static class ReglasPago
{
    public const string Pendiente = "Pendiente";
    public const string EnRevision = "EnRevision";
    public const string Pagado = "Pagado";

    // NUEVO (pagos mixtos): ¿este usuario es quien revisa los pagos de este gasto?
    public static bool EsRevisor(int usuarioId, bool esAdmin, int? pagadoPorId) =>
        pagadoPorId == null ? esAdmin : pagadoPorId == usuarioId;

    public static (string? NuevoEstado, string Mensaje) Reportar(string estadoActual, bool esDueno, bool esRevisor)
    {
        if (!esDueno) return (null, "Solo puedes reportar el pago de tu propia cuota.");
        if (estadoActual == Pagado) return (null, "Esta cuota ya está pagada.");
        if (estadoActual == EnRevision) return (null, "Tu pago ya está en revisión.");
        return esRevisor
            ? (Pagado, "Pago registrado.")
            : (EnRevision, "Pago reportado. Quien cobra este gasto lo revisará.");
    }

    public static (string? NuevoEstado, string Mensaje) Aprobar(string estadoActual, bool esRevisor)
    {
        if (!esRevisor) return (null, "Solo quien cobra este gasto puede aprobar pagos.");
        if (estadoActual == Pagado) return (null, "Esta cuota ya está pagada.");
        return (Pagado, "Pago aprobado.");
    }

    public static (string? NuevoEstado, string Mensaje) Rechazar(string estadoActual, bool esRevisor)
    {
        if (!esRevisor) return (null, "Solo quien cobra este gasto puede rechazar pagos.");
        if (estadoActual != EnRevision) return (null, "Solo se pueden rechazar pagos que están en revisión.");
        return (Pendiente, "Pago rechazado. La cuota vuelve a quedar pendiente.");
    }

    /// <summary>
    /// NUEVO (pagos mixtos): revisa los datos de "Pagó" y "Entre" de un gasto nuevo.
    /// Devuelve la lista de participantes (sin repetidos, en el orden del grupo) o un mensaje de error.
    /// Si no se eligió a nadie en "Entre", el gasto se divide entre todos los miembros.
    /// </summary>
    public static (List<int>? Participantes, string? Error) ValidarReparto(List<int> miembrosGrupo, int? pagadoPorId, List<int>? participantesIds)
    {
        if (pagadoPorId != null && !miembrosGrupo.Contains(pagadoPorId.Value))
            return (null, "Quien pagó debe ser miembro del grupo.");

        if (participantesIds == null || participantesIds.Count == 0)
            return (miembrosGrupo.ToList(), null);

        if (participantesIds.Any(id => !miembrosGrupo.Contains(id)))
            return (null, "Solo se puede dividir entre miembros del grupo.");

        return (miembrosGrupo.Where(participantesIds.Contains).ToList(), null);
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
