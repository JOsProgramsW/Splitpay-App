using SplitPay.API.DTOs;
using SplitPay.API.Models;
using SplitPay.API.Repositories;

namespace SplitPay.API.Services;

public class GastoService : IGastoService
{
    private readonly IGastoRepository _repo;

    public GastoService(IGastoRepository repo)
    {
        _repo = repo;
    }

    public async Task<GrupoResumenDto> ObtenerResumenGrupoAsync(int grupoId, int usuarioId)
    {
        var grupo = await _repo.ObtenerGrupoConMiembrosAsync(grupoId)
            ?? throw new KeyNotFoundException("Grupo no encontrado.");

        var miembros = await _repo.ObtenerMiembrosGrupoAsync(grupoId);
        var cuotasGrupo = await _repo.ObtenerCuotasPorGrupoAsync(grupoId);
        var membresias = await _repo.ObtenerMembresiasGrupoAsync(grupoId); // NUEVO: el rol depende del grupo

        // CAMBIO (mig4): cada cuota se le debe a quien pagó el gasto. Los gastos viejos sin "Pagó"
        // (lo cobraba el grupo) se le deben al administrador.
        var gastosGrupo = await _repo.ObtenerGastosPorGrupoAsync(grupoId);
        var adminId = membresias.FirstOrDefault(x => x.Rol == "Admin")?.UsuarioId ?? 0;
        var cobradorDe = gastosGrupo.ToDictionary(g => g.GastoId, g => g.PagadoPorId ?? adminId);
        var deudas = cuotasGrupo
            .Select(c => (c.UsuarioId, cobradorDe.GetValueOrDefault(c.GastoId, adminId), c.MontoAsignado, c.EstadoPago))
            .ToList();
        string nombreDe(int id) => miembros.FirstOrDefault(m => m.UsuarioId == id)?.NombreCompleto ?? "Alguien que salió del grupo";
        List<SaldoDto> aDto(List<(int UsuarioId, decimal Monto)> lista) =>
            lista.Select(x => new SaldoDto { UsuarioId = x.UsuarioId, Nombre = nombreDe(x.UsuarioId), Monto = x.Monto }).ToList();
        // NUEVO (mig4): a quien le debes, ves cómo pagarle
        var cuentas = aDto(ReglasGrupo.Cuentas(deudas, usuarioId));
        foreach (var c in cuentas.Where(c => c.Monto < 0))
            c.DatosPago = miembros.FirstOrDefault(m => m.UsuarioId == c.UsuarioId)?.DatosPago;
        var (debes, teDeben) = ReglasGrupo.Saldos(deudas, usuarioId);
        var deudaIndividual = debes.Sum(x => x.Monto);

        // CAMBIO (mig4): por cobrar = lo que se debe entre miembros; cobrado = lo que ya se pagó
        // (sin contar la parte de quien pagó, que no se cobra)
        var totalPorRecaudar = deudas.Where(d => d.EstadoPago != "Pagado" && d.UsuarioId != d.Item2).Sum(d => d.MontoAsignado);
        var totalRecaudado = deudas.Where(d => d.EstadoPago == "Pagado" && d.UsuarioId != d.Item2).Sum(d => d.MontoAsignado);

        // NUEVO (mig2): lo que se gastó este mes (para "Mis gastos" personales)
        var inicioMes = new DateTime(DateTime.Today.Year, DateTime.Today.Month, 1);
        var gastadoEsteMes = gastosGrupo
            .Where(g => g.FechaGasto >= inicioMes)
            .Sum(g => g.MontoTotal);

        return new GrupoResumenDto
        {
            GrupoId = grupo.GrupoId,
            NombreGrupo = grupo.NombreGrupo,
            CodigoInvitacion = grupo.CodigoInvitacion,
            DeudaPendienteIndividual = deudaIndividual,
            TotalPorRecaudarGrupo = totalPorRecaudar,
            TotalRecaudadoGrupo = totalRecaudado,
            TotalMiembros = miembros.Count,
            EsPersonal = grupo.EsPersonal,
            GastadoEsteMes = gastadoEsteMes,
            PresupuestoMensual = grupo.PresupuestoMensual, // NUEVO (mig3)
            TeDeben = teDeben.Sum(x => x.Monto),
            Debes = aDto(debes),
            DeudoresTuyos = aDto(teDeben),
            Cuentas = cuentas,
            Miembros = miembros.Select(m => new MiembroGrupoDto
            {
                UsuarioId = m.UsuarioId,
                NombreCompleto = m.NombreCompleto,
                Email = m.Email,
                Rol = membresias.FirstOrDefault(x => x.UsuarioId == m.UsuarioId)?.Rol ?? "Miembro",
                DeudaPendiente = ReglasGrupo.Saldos(deudas, m.UsuarioId).Debes.Sum(x => x.Monto), // NUEVO (mig4)
                PorCobrar = ReglasGrupo.Saldos(deudas, m.UsuarioId).TeDeben.Sum(x => x.Monto)
            }).ToList()
        };
    }

    public async Task<GastoResponseDto> CrearGastoConProrrateoAsync(int grupoId, int creadoPorId, CreateGastoDto dto, DateTime? fecha = null)
    {
        var miembros = await _repo.ObtenerMiembrosGrupoAsync(grupoId);
        if (miembros.Count == 0)
            throw new InvalidOperationException("El grupo no tiene miembros activos para prorratear el gasto.");

        // NUEVO (pagos mixtos): "Pagó" y "Entre". Si no se mandan, queda igual que antes (todos, lo cobra el grupo).
        // CAMBIO (mig4): si no se dice quién pagó, pagó quien lo anota (ya no "el grupo")
        var pagadoPorId = dto.PagadoPorId ?? creadoPorId;
        var (participantes, error) = ReglasPago.ValidarReparto(
            miembros.Select(m => m.UsuarioId).ToList(), pagadoPorId, dto.ParticipantesIds);
        if (participantes == null)
            throw new ArgumentException(error);

        // Cálculo equitativo con precisión de 2 decimales y ajuste de redondeo en el primer integrante
        // Prorrateo en ReglasPago para poder probarlo con pruebas unitarias
        // CAMBIO (mig3): si se fijó cuánto paga alguien, eso se respeta y el resto se reparte igual
        if (dto.Montos != null && dto.Montos.Select(m => m.UsuarioId).Distinct().Count() != dto.Montos.Count)
            throw new ArgumentException("Hay una persona con dos montos.");
        var (montos, errorMontos) = ReglasPago.Repartir(
            dto.MontoTotal, participantes, dto.Montos?.ToDictionary(m => m.UsuarioId, m => m.Monto));
        if (montos == null)
            throw new ArgumentException(errorMontos);

        // NUEVO (mig2, sin grupo): en "Mis gastos" no hay a quién cobrarle; el gasto queda pagado.
        var esPersonal = (await _repo.ObtenerGrupoConMiembrosAsync(grupoId))?.EsPersonal ?? false;

        var nuevoGasto = new GastoComun
        {
            GrupoId = grupoId,
            CreadoPorId = creadoPorId,
            Concepto = dto.Concepto.Trim(),
            Descripcion = dto.Descripcion?.Trim(),
            Categoria = string.IsNullOrWhiteSpace(dto.Categoria) ? null : dto.Categoria.Trim(),
            MontoTotal = dto.MontoTotal,
            FechaGasto = fecha ?? dto.FechaGasto ?? DateTime.Now,
            PagadoPorId = pagadoPorId // NUEVO (pagos mixtos)
        };

        var cuotas = new List<CuotaIndividual>();
        for (int i = 0; i < participantes.Count; i++)
        {
            // NUEVO (pagos mixtos): quien pagó la cuenta ya cubrió su propia parte
            bool esQuienPago = participantes[i] == pagadoPorId || esPersonal;
            cuotas.Add(new CuotaIndividual
            {
                UsuarioId = participantes[i],
                MontoAsignado = montos[i],
                EstadoPago = esQuienPago ? ReglasPago.Pagado : ReglasPago.Pendiente,
                FechaPago = esQuienPago ? DateTime.Now : null,
                NotaPago = esPersonal ? "Gasto personal" : esQuienPago ? "Pagó la cuenta" : null
            });
        }

        var gastoGuardado = await _repo.CrearGastoConCuotasTransaccionalAsync(nuevoGasto, cuotas);
        return (await ObtenerDetalleGastoAsync(gastoGuardado.GastoId, grupoId))!;
    }

    public async Task<List<GastoResponseDto>> ListarGastosGrupoAsync(int grupoId, string? filtroEstado = null)
    {
        var gastos = await _repo.ObtenerGastosPorGrupoAsync(grupoId);
        var miembros = await _repo.ObtenerMiembrosGrupoAsync(grupoId);
        var cuotas = await _repo.ObtenerCuotasPorGrupoAsync(grupoId);
        var conTicket = await _repo.GastosConTicketAsync(grupoId); // NUEVO (mig4)

        var resultado = new List<GastoResponseDto>();

        foreach (var g in gastos)
        {
            var cuotasGasto = cuotas.Where(c => c.GastoId == g.GastoId).ToList();
            var creador = miembros.FirstOrDefault(m => m.UsuarioId == g.CreadoPorId)?.NombreCompleto ?? "Admin";

            var dto = new GastoResponseDto
            {
                GastoId = g.GastoId,
                Concepto = g.Concepto,
                Descripcion = g.Descripcion,
                Categoria = g.Categoria,
                MontoTotal = g.MontoTotal,
                FechaGasto = g.FechaGasto,
                CreadoPor = creador,
                CreadoPorId = g.CreadoPorId,
                PagadoPorId = g.PagadoPorId, // NUEVO (pagos mixtos)
                PagadoPor = g.PagadoPorId == null ? null
                    : miembros.FirstOrDefault(m => m.UsuarioId == g.PagadoPorId)?.NombreCompleto ?? "Usuario",
                TotalCuotas = cuotasGasto.Count,
                CuotasPagadas = cuotasGasto.Count(c => c.EstadoPago == "Pagado"),
                TieneTicket = conTicket.Contains(g.GastoId), // NUEVO (mig4)
                Cuotas = cuotasGasto.Select(c => new CuotaDetalleDto
                {
                    CuotaId = c.CuotaId,
                    UsuarioId = c.UsuarioId,
                    NombreUsuario = miembros.FirstOrDefault(m => m.UsuarioId == c.UsuarioId)?.NombreCompleto ?? "Usuario",
                    MontoAsignado = c.MontoAsignado,
                    EstadoPago = c.EstadoPago,
                    FechaPago = c.FechaPago,
                    NotaPago = c.NotaPago,
                    TieneComprobante = c.Comprobante != null // NUEVO (mig2)
                }).ToList()
            };

            if (!string.IsNullOrWhiteSpace(filtroEstado) &&
                filtroEstado.Equals("Pendientes", StringComparison.OrdinalIgnoreCase))
            {
                if (dto.CuotasPagadas < dto.TotalCuotas)
                    resultado.Add(dto);
            }
            else
            {
                resultado.Add(dto);
            }
        }

        return resultado;
    }

    public async Task<GastoResponseDto?> ObtenerDetalleGastoAsync(int gastoId, int grupoId)
    {
        var gasto = await _repo.ObtenerGastoDetalleAsync(gastoId, grupoId);
        if (gasto == null) return null;

        var lista = await ListarGastosGrupoAsync(grupoId);
        return lista.FirstOrDefault(x => x.GastoId == gastoId);
    }

    public async Task<bool> ActualizarGastoAsync(int gastoId, int grupoId, UpdateGastoDto dto)
    {
        var gasto = await _repo.ObtenerGastoDetalleAsync(gastoId, grupoId);
        if (gasto == null) return false;

        gasto.Concepto = dto.Concepto.Trim();
        gasto.Descripcion = dto.Descripcion?.Trim();
        if (dto.Categoria != null) gasto.Categoria = string.IsNullOrWhiteSpace(dto.Categoria) ? null : dto.Categoria.Trim();

        if (dto.MontoTotal.HasValue || dto.FechaGasto.HasValue)
        {
            var grupo = await _repo.ObtenerGrupoConMiembrosAsync(grupoId);
            if (grupo?.EsPersonal != true) throw new ArgumentException("Solo puedes cambiar monto y fecha en Mis gastos.");
            if (dto.FechaGasto.HasValue) gasto.FechaGasto = dto.FechaGasto.Value;
            if (dto.MontoTotal.HasValue) return await _repo.ActualizarGastoPersonalAsync(gasto, dto.MontoTotal.Value);
        }

        return await _repo.ActualizarGastoAsync(gasto);
    }

    // NUEVO (mig4): foto del ticket. Cualquiera del grupo la ve; la pone o la quita quien anotó o pagó el gasto, o el admin.
    public async Task<string?> ObtenerTicketAsync(int gastoId, int grupoId)
    {
        var gasto = await _repo.ObtenerGastoDetalleAsync(gastoId, grupoId);
        return gasto == null ? null : await _repo.ObtenerTicketAsync(gastoId);
    }

    public async Task<(bool Exito, string Mensaje)> GuardarTicketAsync(int gastoId, int grupoId, int usuarioId, bool esAdmin, string? foto)
    {
        var gasto = await _repo.ObtenerGastoDetalleAsync(gastoId, grupoId);
        if (gasto == null) return (false, "Gasto no encontrado.");
        if (!esAdmin && gasto.CreadoPorId != usuarioId && gasto.PagadoPorId != usuarioId)
            return (false, "Solo quien anotó o pagó el gasto puede cambiar la foto del ticket.");
        if (foto != null && (!foto.StartsWith("data:image/") || foto.Length > 3_000_000))
            return (false, "La foto no es válida o pesa demasiado.");
        await _repo.GuardarTicketAsync(gastoId, usuarioId, foto);
        return (true, foto == null ? "Foto quitada." : "Foto guardada.");
    }

    public async Task<(bool Exito, string Mensaje)> EliminarGastoAsync(int gastoId, int grupoId)
    {
        var gasto = await _repo.ObtenerGastoDetalleAsync(gastoId, grupoId);
        if (gasto == null)
            return (false, "Gasto no encontrado.");

        // CAMBIO (pagos mixtos): la cuota de quien pagó la cuenta no cuenta como "pago aprobado"
        // CAMBIO (mig2): en "Mis gastos" todo nace pagado y no hay a quién afectar, así que siempre se puede borrar
        var esPersonal = (await _repo.ObtenerGrupoConMiembrosAsync(grupoId))?.EsPersonal ?? false;
        if (!esPersonal && await _repo.TieneCuotasPagadasAsync(gastoId, gasto.PagadoPorId))
            return (false, "No se puede eliminar un gasto que ya cuenta con cuotas aprobadas.");

        await _repo.EliminarGastoAsync(gasto);
        return (true, "Gasto eliminado correctamente.");
    }
}
