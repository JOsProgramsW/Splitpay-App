import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GastoResponse } from '../types/gastos';
import { colors, type, formatMoney } from '../theme/ios';
import { IconTile, Chip } from './IOS';
import { iconoDeGasto } from '../utils/iconos';
import { useAuth } from '../context/AuthContext';

interface Props {
  gasto: GastoResponse;
}

// CAMBIO (iOS v2): celda con icono de color según el concepto, estado como chip
// y barra de progreso animada (verde al completarse).
// CAMBIO (mig2): "1 de 3 pagadas" en vez de "1/3 pagado", y chip "Pagó …" en los gastos de restaurante.
// CAMBIO (mig2): en "Mis gastos" no hay cuotas: sin chip de pagadas ni barra.
export const ExpenseCard: React.FC<Props> = ({ gasto }) => {
  const esPeriodico = (gasto.descripcion ?? '').startsWith('Pago periódico');
  const { icon, tint } = iconoDeGasto(gasto.concepto, gasto.categoria);
  const { esPersonal, user } = useAuth();
  // CAMBIO (mig4): en un grupo la celda dice qué significa para ti, en lugar de "1 de 3 pagadas"
  const yo = user?.usuarioId;
  const pagueYo = gasto.pagadoPorId === yo;
  const quien = pagueYo ? 'Pagaste tú' : `Pagó ${(gasto.pagadoPor ?? 'alguien').split(' ')[0]}`;
  const miCuota = gasto.cuotas.find((c) => c.usuarioId === yo);
  const meDeben = gasto.cuotas
    .filter((c) => c.usuarioId !== yo && c.estadoPago !== 'Pagado')
    .reduce((t, c) => t + c.montoAsignado, 0);
  const tuParte = pagueYo
    ? meDeben > 0
      ? { texto: `Te deben ${formatMoney(meDeben)}`, color: colors.blue }
      : { texto: 'Ya te pagaron todos', color: colors.green }
    : !miCuota
    ? null
    : miCuota.estadoPago === 'Pagado'
    ? { texto: 'Ya pagaste tu parte', color: colors.green }
    : miCuota.estadoPago === 'EnRevision'
    ? { texto: 'Pago en revisión', color: colors.blue }
    : { texto: `Le debes ${formatMoney(miCuota.montoAsignado)}`, color: colors.orange };
  const fechaCorta = new Date(gasto.fechaGasto).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  const fecha = new Date(gasto.fechaGasto).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <View style={styles.row}>
      <IconTile icon={icon} tint={tint} size={36} />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={styles.top}>
          <Text style={styles.concepto} numberOfLines={1}>
            {gasto.concepto}
          </Text>
          <Text style={styles.monto}>{formatMoney(gasto.montoTotal)}</Text>
        </View>
        <View style={styles.meta}>
          <Text style={[styles.fecha, { flex: 1 }]} numberOfLines={1}>
            {esPersonal ? fecha : `${quien} · ${fechaCorta}`}
          </Text>
          {esPeriodico ? <Chip icon="repeat" text="Periódico" color={colors.secondaryLabel} /> : null}
          {!esPersonal && tuParte ? <Chip text={tuParte.texto} color={tuParte.color} /> : null}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  concepto: { ...type.headline, color: colors.label, flex: 1 },
  monto: { ...type.headline, fontWeight: '700', color: colors.label, fontVariant: ['tabular-nums'] },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fecha: { ...type.footnote, color: colors.secondaryLabel },
});
