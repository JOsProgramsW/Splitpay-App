import React, { useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { gastoService } from '../services/gastoService';
import { cuotaService } from '../services/cuotaService';
import { CuotaDetalle, GastoResponse } from '../types/gastos';
import { Section, Row, FadeIn, IconTile, Avatar, Progress, Button, Field, Esqueleto, AvataresJuntos, IconName, vibrar } from '../components/IOS';
import { FormScroll } from '../components/Teclado'; // NUEVO (mig3): el teclado no tapa los campos
import { haceCuanto } from '../utils/fechas';
import { StatusBadge } from '../components/StatusBadge';
import { colors, type, formatMoney, softShadow, radius } from '../theme/ios';
import { iconoDeGasto } from '../utils/iconos';
import { avisar, confirmar, mensajeDeError } from '../utils/alerta';
import { AdjuntarComprobante, VerComprobante, VerTicket, elegirComprobante } from '../components/Comprobante';
import { DateField } from '../components/DateField';
import { aISO, esFechaValida } from '../utils/fechas';
import { leerMonto } from '../utils/reparto';
import { SelectorCategoria } from '../components/SelectorCategoria';

const fechaCorta = (f?: string | null) =>
  f ? new Date(f).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

// NUEVO: detalle de un gasto.
//  - Cada miembro ve su cuota y puede marcarla como pagada (queda "En revisión").
//  - El admin aprueba o rechaza los pagos reportados, registra pagos en efectivo,
//    y puede editar o eliminar el gasto.
// CAMBIO (pagos mixtos): si un miembro pagó la cuenta, ESE miembro es quien aprueba o rechaza
//    los pagos y tiene el botón "Ya me pagó". Editar y eliminar siguen siendo del admin.
// CAMBIO (mig2, frontend): el encabezado dice cuánto falta, "Tu parte" dice a quién le debes,
//    si no estás en el reparto se explica, y la sección de cuotas lleva cuántas son y cuánto falta cobrar.
// CAMBIO (mig2, "que se sienta viva"): mientras carga se ven bloques que respiran (no una pantalla vacía),
//    el encabezado muestra quiénes participan y hay una sección "Actividad" con lo que ha pasado en el gasto.
// NUEVO (mig2): al marcar tu parte como pagada puedes adjuntar una foto del comprobante (opcional),
//    y quien revisa (o tú) puede verla. En "Mis gastos" (sin grupo) no hay partes ni cuotas que mostrar.
export default function ExpenseDetailScreen() {
  const { user, esAdmin, esPersonal } = useAuth();
  const navigation = useNavigation<any>();
  const { gastoId } = useRoute<any>().params as { gastoId: number };

  const [gasto, setGasto] = useState<GastoResponse | null>(null);
  const [nota, setNota] = useState('');
  const [comprobante, setComprobante] = useState<string | null>(null); // NUEVO (mig2)
  const [verComprobante, setVerComprobante] = useState<number | null>(null); // cuota cuya foto se está viendo
  const [verTicket, setVerTicket] = useState(false); // NUEVO (mig4)
  const [subiendoTicket, setSubiendoTicket] = useState(false);
  const [ocupado, setOcupado] = useState<number | null>(null); // cuota que se está procesando
  const rechazando = useRef<number | null>(null); // NUEVO (mig3): para vibrar distinto al rechazar
  const [editando, setEditando] = useState(false);
  const [concepto, setConcepto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [montoEditado, setMontoEditado] = useState('');
  const [fechaEditada, setFechaEditada] = useState('');
  const [categoria, setCategoria] = useState('');
  const [verCategoria, setVerCategoria] = useState(false);

  const cargar = async () => {
    try {
      const data = await gastoService.obtenerGasto(gastoId);
      setGasto(data);
      setConcepto(data.concepto);
      setDescripcion(data.descripcion ?? '');
      setMontoEditado(String(data.montoTotal));
      setFechaEditada(aISO(new Date(data.fechaGasto)));
      setCategoria(data.categoria ?? '');
    } catch (error) {
      avisar('Error', mensajeDeError(error, 'No se pudo cargar el gasto.'));
      navigation.goBack();
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [gastoId])
  );

  // Ejecuta una acción sobre una cuota y recarga el gasto
  const accionCuota = async (cuotaId: number, accion: () => Promise<{ mensaje: string }>) => {
    try {
      setOcupado(cuotaId);
      const r = await accion();
      vibrar(cuotaId === rechazando.current ? 'aviso' : 'exito'); // NUEVO (mig3)
      await cargar();
      avisar('Listo', r.mensaje);
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setOcupado(null);
      rechazando.current = null;
    }
  };

  const reportar = async (c: CuotaDetalle) => {
    await accionCuota(c.cuotaId, () => cuotaService.reportarPago(c.cuotaId, nota.trim() || undefined, comprobante));
    setComprobante(null);
  };
  const aprobar = (c: CuotaDetalle) => accionCuota(c.cuotaId, () => cuotaService.aprobarPago(c.cuotaId));
  const rechazar = async (c: CuotaDetalle) => {
    if (await confirmar('Rechazar pago', `La cuota de ${c.nombreUsuario} volverá a quedar pendiente.`, 'Rechazar', true)) {
      rechazando.current = c.cuotaId;
      accionCuota(c.cuotaId, () => cuotaService.rechazarPago(c.cuotaId));
    }
  };

  const guardarEdicion = async () => {
    if (!concepto.trim()) return avisar('Validación', 'El concepto no puede quedar vacío.');
    const monto = leerMonto(montoEditado);
    if (esPersonal && !monto) return avisar('Revisa el monto', 'Escribe una cantidad válida mayor a cero, con hasta dos decimales.');
    if (esPersonal && !esFechaValida(fechaEditada)) return avisar('Fecha no válida', 'Elige la fecha del gasto.');
    try {
      await gastoService.actualizarGasto(gastoId, { concepto: concepto.trim(), descripcion: descripcion.trim() || undefined, categoria, ...(esPersonal ? { montoTotal: monto!, fechaGasto: fechaEditada } : {}) });
      setEditando(false);
      await cargar();
    } catch (error) {
      avisar('Error', mensajeDeError(error, 'No se pudo guardar el gasto.'));
    }
  };

  const eliminar = async () => {
    if (!(await confirmar('Eliminar gasto', 'Se borrará el gasto y todas sus cuotas. No se puede deshacer.', 'Eliminar', true))) return;
    try {
      await gastoService.eliminarGasto(gastoId);
      vibrar('aviso'); // NUEVO (mig3)
      navigation.goBack();
    } catch (error) {
      avisar('No se pudo eliminar', mensajeDeError(error, 'Intenta de nuevo.'));
    }
  };

  if (!gasto)
    return (
      <ScrollView style={styles.container}>
        <View style={[styles.cabecera, { gap: 10 }]}>
          <Esqueleto ancho={52} alto={52} redondeo={12} />
          <Esqueleto ancho={120} alto={14} />
          <Esqueleto ancho={170} alto={34} />
          <Esqueleto ancho={210} alto={12} />
        </View>
        <View style={{ marginHorizontal: 16, gap: 10 }}>
          <Esqueleto alto={54} redondeo={12} />
          <Esqueleto alto={160} redondeo={12} />
        </View>
      </ScrollView>
    );

  const { icon, tint } = iconoDeGasto(gasto.concepto, gasto.categoria);
  const completo = gasto.totalCuotas > 0 && gasto.cuotasPagadas === gasto.totalCuotas;
  const miCuota = gasto.cuotas.find((c) => c.usuarioId === user?.usuarioId);
  // La cuota de quien pagó la cuenta nace pagada; no cuenta para bloquear el borrado
  const hayPagados = !esPersonal && gasto.cuotas.some((c) => c.estadoPago === 'Pagado' && c.usuarioId !== gasto.pagadoPorId);
  // NUEVO (pagos mixtos): quién revisa los pagos de este gasto
  const esRevisor = gasto.pagadoPorId ? gasto.pagadoPorId === user?.usuarioId : esAdmin;
  // NUEVO (mig4): la foto del ticket la pone quien anotó o pagó el gasto, o el admin
  const puedeTicket = esAdmin || esPersonal || gasto.creadoPorId === user?.usuarioId || gasto.pagadoPorId === user?.usuarioId;
  const ponerTicket = async () => {
    try {
      setSubiendoTicket(true);
      const foto = await elegirComprobante();
      if (!foto) return;
      await gastoService.guardarTicket(gasto.gastoId, foto);
      vibrar('exito');
      cargar();
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'No se pudo guardar la foto.'));
    } finally {
      setSubiendoTicket(false);
    }
  };
  const quitarTicket = async () => {
    if (!(await confirmar('Quitar foto del ticket', 'La foto se borra de este gasto.', 'Quitar', true))) return;
    try {
      await gastoService.quitarTicket(gasto.gastoId);
      cargar();
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'Intenta de nuevo.'));
    }
  };
  const quienCobra = gasto.pagadoPorId ? gasto.pagadoPor ?? 'quien pagó' : 'el administrador';
  // NUEVO (mig2): lo que falta por pagar entre todos
  const faltante = gasto.cuotas.filter((c) => c.estadoPago !== 'Pagado').reduce((s, c) => s + c.montoAsignado, 0);
  const porRevisar = gasto.cuotas.filter((c) => c.estadoPago === 'EnRevision').length;

  // NUEVO (mig2): lo que ha pasado en el gasto, de lo más nuevo a lo más viejo (sale de los mismos datos)
  const actividad: { fecha: string; icon: IconName; texto: string; nota?: string | null }[] = [
    { fecha: gasto.fechaGasto, icon: 'receipt' as IconName, texto: `${gasto.creadoPor} registró el gasto` },
    ...(gasto.pagadoPor ? [{ fecha: gasto.fechaGasto, icon: 'card' as IconName, texto: `${gasto.pagadoPor} pagó la cuenta completa` }] : []),
    ...gasto.cuotas
      .filter((c) => !esPersonal && c.fechaPago && c.usuarioId !== gasto.pagadoPorId)
      .map((c) => ({
        fecha: c.fechaPago!,
        icon: (c.estadoPago === 'Pagado' ? 'checkmark-circle' : 'time') as IconName,
        texto:
          c.estadoPago === 'Pagado'
            ? `${c.nombreUsuario.split(' ')[0]} pagó ${formatMoney(c.montoAsignado)}`
            : `${c.nombreUsuario.split(' ')[0]} avisó que ya pagó`,
        nota: [c.notaPago, c.tieneComprobante ? 'con comprobante' : null].filter(Boolean).join(' · '),
      })),
  ].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

  return (
    <FormScroll style={styles.container} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {/* Encabezado del gasto */}
      <FadeIn style={[styles.cabecera, softShadow]}>
        <IconTile icon={icon} tint={tint} size={52} />
        <Text style={styles.concepto}>{gasto.concepto}</Text>
        <Text style={styles.monto}>{formatMoney(gasto.montoTotal)}</Text>
        <Text style={styles.meta}>
          {fechaCorta(gasto.fechaGasto)} · Registró {gasto.creadoPor}
        </Text>
        {gasto.pagadoPor ? <Text style={styles.meta}>Pagó la cuenta {gasto.pagadoPor}</Text> : null}
        {/* NUEVO (mig2): quiénes participan (en "Mis gastos" solo estás tú, no se muestra) */}
        {!esPersonal ? (
        <View style={styles.participantes}>
          <AvataresJuntos nombres={gasto.cuotas.map((c) => c.nombreUsuario)} size={26} />
          <Text style={styles.meta}>
            Entre {gasto.cuotas.length} {gasto.cuotas.length === 1 ? 'persona' : 'personas'}
          </Text>
        </View>
        ) : null}
        {gasto.descripcion ? <Text style={styles.descripcion}>{gasto.descripcion}</Text> : null}
        {!esPersonal ? (
        <View style={styles.avance}>
          <Progress value={gasto.totalCuotas ? gasto.cuotasPagadas / gasto.totalCuotas : 0} color={completo ? colors.green : colors.blue} />
          <Text style={styles.avanceTexto}>
            {completo ? 'Liquidado' : `${gasto.cuotasPagadas} de ${gasto.totalCuotas} cuotas pagadas · faltan ${formatMoney(faltante)}`}
          </Text>
        </View>
        ) : null}
      </FadeIn>

      {/* NUEVO (mig4): foto del ticket */}
      {gasto.tieneTicket ? (
        <Section>
          <Row icon="receipt" tint="blue" title="Ver foto del ticket" onPress={() => setVerTicket(true)} />
          {puedeTicket ? <Row title="Quitar foto" destructive chevron={false} onPress={quitarTicket} /> : null}
        </Section>
      ) : puedeTicket ? (
        <Section>
          <Row icon="camera" tint="blue" title={subiendoTicket ? 'Guardando foto…' : 'Agregar foto del ticket'} onPress={subiendoTicket ? undefined : ponerTicket} />
        </Section>
      ) : null}

      {/* Mi cuota (en "Mis gastos" no hay partes que pagar) */}
      {esPersonal ? null : miCuota ? (
        <Section
          title="Tu parte"
          index={1}
          footer={
            miCuota.estadoPago === 'EnRevision'
              ? `Reportaste tu pago el ${fechaCorta(miCuota.fechaPago)}. Lo revisará ${quienCobra}.`
              : miCuota.estadoPago === 'Pagado'
                ? miCuota.usuarioId === gasto.pagadoPorId
                  ? 'Tú pagaste la cuenta, así que tu parte ya está cubierta.'
                  : `Pagada el ${fechaCorta(miCuota.fechaPago)}.`
                : esRevisor
                  ? 'Como tú cobras este gasto, tu pago queda registrado al momento.'
                  : `Le debes ${formatMoney(miCuota.montoAsignado)} a ${quienCobra}. Págale por fuera de la app y después avísale aquí para que lo confirme.`
          }
        >
          <Row title="Tu parte" value={formatMoney(miCuota.montoAsignado)} right={<StatusBadge estado={miCuota.estadoPago} />} />
          {miCuota.estadoPago === 'Pendiente' ? (
            <View style={styles.pagoBox}>
              <Field label="Nota" placeholder="Opcional: transferencia, efectivo…" value={nota} onChangeText={setNota} maxLength={150} />
              {!esRevisor ? <AdjuntarComprobante valor={comprobante} onCambiar={setComprobante} /> : null}
              <Button
                title="Ya pagué"
                icon="checkmark-circle"
                loading={ocupado === miCuota.cuotaId}
                onPress={() => reportar(miCuota)}
              />
            </View>
          ) : null}
        </Section>
      ) : (
        <Section title="Tu parte" index={1} footer="Este gasto se dividió solo entre las personas de abajo.">
          <Row icon="remove-circle-outline" tint="gray" title="No participas en este gasto" />
        </Section>
      )}

      {/* Cuotas de todos */}
      {!esPersonal ? (
      <Section title={`Partes de la cuenta (${gasto.cuotas.length})`} index={2} footer={
          esRevisor
            ? gasto.pagadoPorId
              ? `Tú pagaste la cuenta: aprueba los pagos que te reporten o toca "Ya me pagó".${porRevisar ? ` Tienes ${porRevisar} por revisar.` : ''}`
              : `Aprueba los pagos reportados o registra un pago en efectivo.${porRevisar ? ` Hay ${porRevisar} por revisar.` : ''}`
            : completo
              ? 'Todos ya pagaron.'
              : `Faltan ${formatMoney(faltante)} por cobrar.`
        }
      >
        {gasto.cuotas.map((c) => (
          <View key={c.cuotaId} style={styles.cuota}>
            <View style={styles.cuotaFila}>
              <Avatar nombre={c.nombreUsuario} size={34} />
              <View style={{ flex: 1 }}>
                <Text style={styles.nombre} numberOfLines={1}>
                  {c.nombreUsuario}
                  {c.usuarioId === user?.usuarioId ? ' (tú)' : ''}
                </Text>
                {c.notaPago || c.fechaPago ? (
                  <Text style={styles.sub} numberOfLines={1}>
                    {[fechaCorta(c.fechaPago), c.notaPago].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={styles.cuotaMonto}>{formatMoney(c.montoAsignado)}</Text>
                <StatusBadge estado={c.estadoPago} />
              </View>
            </View>

            {/* NUEVO (mig2): la foto la ven quien pagó y quien revisa */}
            {c.tieneComprobante && (esRevisor || c.usuarioId === user?.usuarioId) ? (
              <View style={styles.acciones}>
                <Button title="Ver comprobante" variant="plain" size="small" icon="image-outline" onPress={() => setVerComprobante(c.cuotaId)} />
              </View>
            ) : null}
            {esRevisor && c.estadoPago === 'EnRevision' ? (
              <View style={styles.acciones}>
                <Button title="Rechazar" variant="gray" size="small" onPress={() => rechazar(c)} disabled={ocupado !== null} />
                <Button title="Aprobar" variant="tinted" size="small" icon="checkmark" color={colors.green} onPress={() => aprobar(c)} loading={ocupado === c.cuotaId} />
              </View>
            ) : null}
            {esRevisor && c.estadoPago === 'Pendiente' && c.usuarioId !== user?.usuarioId ? (
              <View style={styles.acciones}>
                <Button
                  title={gasto.pagadoPorId ? 'Ya me pagó' : 'Registrar pago en efectivo'}
                  variant="plain"
                  size="small"
                  icon={gasto.pagadoPorId ? 'checkmark-circle-outline' : 'cash-outline'}
                  onPress={() => aprobar(c)}
                  loading={ocupado === c.cuotaId}
                />
              </View>
            ) : null}
          </View>
        ))}
      </Section>
      ) : null}

      {/* NUEVO (mig2): actividad del gasto */}
      <Section title="Actividad" index={3}>
        {actividad.map((a, i) => (
          <Row
            key={i}
            icon={a.icon}
            tint={a.icon === 'checkmark-circle' ? 'blue' : a.icon === 'time' ? 'teal' : 'blue'}
            title={a.texto}
            subtitle={[haceCuanto(a.fecha), a.nota].filter(Boolean).join(' · ')}
          />
        ))}
      </Section>

      {/* Administración del gasto */}
      {esAdmin ? (
        editando ? (
          <Section title="Editar gasto" index={4} footer={esPersonal ? undefined : 'El monto no se puede cambiar porque ya está repartido.'}>
            <View style={styles.pagoBox}>
              <Field label="Concepto" value={concepto} onChangeText={setConcepto} maxLength={100} />
              {esPersonal ? <Field label="Monto" value={montoEditado} onChangeText={setMontoEditado} keyboardType="decimal-pad" /> : null}
              {esPersonal && fechaEditada ? <DateField label="Fecha" value={fechaEditada} onChange={setFechaEditada} /> : null}
              <Row title="Categoría" value={categoria || 'Automática'} onPress={() => setVerCategoria(true)} />
              <Field label="Notas" placeholder="Opcional" value={descripcion} onChangeText={setDescripcion} maxLength={250} />
              <View style={styles.acciones}>
                <Button title="Cancelar" variant="gray" size="medium" onPress={() => setEditando(false)} />
                <Button title="Guardar" size="medium" onPress={guardarEdicion} />
              </View>
            </View>
          </Section>
        ) : (
          <Section index={4} footer={hayPagados ? 'No se puede eliminar un gasto que ya tiene cuotas pagadas.' : undefined}>
            <Row title={esPersonal ? 'Editar gasto' : 'Editar concepto y notas'} icon="create" tint="blue" onPress={() => setEditando(true)} />
            {!hayPagados ? <Row title="Eliminar gasto" destructive chevron={false} onPress={eliminar} /> : null}
          </Section>
        )
      ) : null}

      <VerComprobante cuotaId={verComprobante} onCerrar={() => setVerComprobante(null)} />
      <VerTicket gastoId={verTicket ? gasto.gastoId : null} onCerrar={() => setVerTicket(false)} />
      <SelectorCategoria visible={verCategoria} valor={categoria} onElegir={setCategoria} onCerrar={() => setVerCategoria(false)} />
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  cabecera: {
    margin: 16,
    marginBottom: 26,
    padding: 20,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.card + 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  concepto: { ...type.headline, color: colors.secondaryLabel, marginTop: 12 },
  monto: { fontSize: 40, fontWeight: '800', letterSpacing: -1, color: colors.label, fontVariant: ['tabular-nums'], marginTop: 2 },
  meta: { ...type.footnote, color: colors.secondaryLabel, marginTop: 4 },
  descripcion: { ...type.subhead, color: colors.label, textAlign: 'center', marginTop: 10 },
  avance: { alignSelf: 'stretch', marginTop: 18, gap: 6 },
  avanceTexto: { ...type.footnote, color: colors.secondaryLabel, textAlign: 'center' },
  pagoBox: { padding: 16, gap: 12 },
  cuota: { paddingVertical: 11, paddingHorizontal: 16, gap: 10 },
  cuotaFila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nombre: { ...type.body, color: colors.label },
  sub: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
  cuotaMonto: { ...type.subhead, fontWeight: '600', color: colors.label, fontVariant: ['tabular-nums'] },
  acciones: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  participantes: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
});
