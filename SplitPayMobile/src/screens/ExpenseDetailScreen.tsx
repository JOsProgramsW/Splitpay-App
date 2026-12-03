import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { gastoService } from '../services/gastoService';
import { cuotaService } from '../services/cuotaService';
import { CuotaDetalle, GastoResponse } from '../types/gastos';
import { Section, Row, FadeIn, IconTile, Avatar, Progress, Button, Field } from '../components/IOS';
import { StatusBadge } from '../components/StatusBadge';
import { colors, type, formatMoney, softShadow, radius } from '../theme/ios';
import { iconoDeGasto } from '../utils/iconos';
import { avisar, confirmar, mensajeDeError } from '../utils/alerta';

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
export default function ExpenseDetailScreen() {
  const { user, esAdmin } = useAuth();
  const navigation = useNavigation<any>();
  const { gastoId } = useRoute<any>().params as { gastoId: number };

  const [gasto, setGasto] = useState<GastoResponse | null>(null);
  const [nota, setNota] = useState('');
  const [ocupado, setOcupado] = useState<number | null>(null); // cuota que se está procesando
  const [editando, setEditando] = useState(false);
  const [concepto, setConcepto] = useState('');
  const [descripcion, setDescripcion] = useState('');

  const cargar = async () => {
    try {
      const data = await gastoService.obtenerGasto(gastoId);
      setGasto(data);
      setConcepto(data.concepto);
      setDescripcion(data.descripcion ?? '');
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
      await cargar();
      avisar('Listo', r.mensaje);
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setOcupado(null);
    }
  };

  const reportar = (c: CuotaDetalle) => accionCuota(c.cuotaId, () => cuotaService.reportarPago(c.cuotaId, nota.trim() || undefined));
  const aprobar = (c: CuotaDetalle) => accionCuota(c.cuotaId, () => cuotaService.aprobarPago(c.cuotaId));
  const rechazar = async (c: CuotaDetalle) => {
    if (await confirmar('Rechazar pago', `La cuota de ${c.nombreUsuario} volverá a quedar pendiente.`, 'Rechazar', true))
      accionCuota(c.cuotaId, () => cuotaService.rechazarPago(c.cuotaId));
  };

  const guardarEdicion = async () => {
    if (!concepto.trim()) return avisar('Validación', 'El concepto no puede quedar vacío.');
    try {
      await gastoService.actualizarGasto(gastoId, { concepto: concepto.trim(), descripcion: descripcion.trim() || undefined });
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
      navigation.goBack();
    } catch (error) {
      avisar('No se pudo eliminar', mensajeDeError(error, 'Intenta de nuevo.'));
    }
  };

  if (!gasto) return <ActivityIndicator style={{ marginTop: 60 }} />;

  const { icon, tint } = iconoDeGasto(gasto.concepto);
  const completo = gasto.totalCuotas > 0 && gasto.cuotasPagadas === gasto.totalCuotas;
  const miCuota = gasto.cuotas.find((c) => c.usuarioId === user?.usuarioId);
  // La cuota de quien pagó la cuenta nace pagada; no cuenta para bloquear el borrado
  const hayPagados = gasto.cuotas.some((c) => c.estadoPago === 'Pagado' && c.usuarioId !== gasto.pagadoPorId);
  // NUEVO (pagos mixtos): quién revisa los pagos de este gasto
  const esRevisor = gasto.pagadoPorId ? gasto.pagadoPorId === user?.usuarioId : esAdmin;
  const quienCobra = gasto.pagadoPorId ? gasto.pagadoPor ?? 'quien pagó' : 'el administrador';
  // NUEVO (mig2): lo que falta por pagar entre todos
  const faltante = gasto.cuotas.filter((c) => c.estadoPago !== 'Pagado').reduce((s, c) => s + c.montoAsignado, 0);
  const porRevisar = gasto.cuotas.filter((c) => c.estadoPago === 'EnRevision').length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {/* Encabezado del gasto */}
      <FadeIn style={[styles.cabecera, softShadow]}>
        <IconTile icon={icon} tint={tint} size={52} />
        <Text style={styles.concepto}>{gasto.concepto}</Text>
        <Text style={styles.monto}>{formatMoney(gasto.montoTotal)}</Text>
        <Text style={styles.meta}>
          {fechaCorta(gasto.fechaGasto)} · Registró {gasto.creadoPor}
        </Text>
        {gasto.pagadoPor ? <Text style={styles.meta}>Pagó la cuenta {gasto.pagadoPor}</Text> : null}
        {gasto.descripcion ? <Text style={styles.descripcion}>{gasto.descripcion}</Text> : null}
        <View style={styles.avance}>
          <Progress value={gasto.totalCuotas ? gasto.cuotasPagadas / gasto.totalCuotas : 0} color={completo ? colors.green : colors.blue} />
          <Text style={styles.avanceTexto}>
            {completo ? 'Liquidado' : `${gasto.cuotasPagadas} de ${gasto.totalCuotas} cuotas pagadas · faltan ${formatMoney(faltante)}`}
          </Text>
        </View>
      </FadeIn>

      {/* Mi cuota */}
      {miCuota ? (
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
                  : `Le debes ${formatMoney(miCuota.montoAsignado)} a ${quienCobra}. Cuando le pagues, márcalo aquí para que lo confirme.`
          }
        >
          <Row title="Te toca pagar" value={formatMoney(miCuota.montoAsignado)} right={<StatusBadge estado={miCuota.estadoPago} />} />
          {miCuota.estadoPago === 'Pendiente' ? (
            <View style={styles.pagoBox}>
              <Field label="Nota" placeholder="Opcional: transferencia, efectivo…" value={nota} onChangeText={setNota} maxLength={150} />
              <Button
                title="Marcar como pagado"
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
      <Section title={`Cuotas (${gasto.cuotas.length})`} index={2} footer={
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

      {/* Administración del gasto */}
      {esAdmin ? (
        editando ? (
          <Section title="Editar gasto" index={3} footer="El monto no se puede cambiar porque ya está repartido en cuotas.">
            <View style={styles.pagoBox}>
              <Field label="Concepto" value={concepto} onChangeText={setConcepto} maxLength={100} />
              <Field label="Notas" placeholder="Opcional" value={descripcion} onChangeText={setDescripcion} maxLength={250} />
              <View style={styles.acciones}>
                <Button title="Cancelar" variant="gray" size="medium" onPress={() => setEditando(false)} />
                <Button title="Guardar" size="medium" onPress={guardarEdicion} />
              </View>
            </View>
          </Section>
        ) : (
          <Section index={3} footer={hayPagados ? 'No se puede eliminar un gasto que ya tiene cuotas pagadas.' : undefined}>
            <Row title="Editar concepto y notas" icon="create" tint="blue" onPress={() => setEditando(true)} />
            {!hayPagados ? <Row title="Eliminar gasto" destructive chevron={false} onPress={eliminar} /> : null}
          </Section>
        )
      ) : null}
    </ScrollView>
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
});
