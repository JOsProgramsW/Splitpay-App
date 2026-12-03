import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GastoResponse } from '../types/gastos';
import { colors, type, formatMoney } from '../theme/ios';
import { IconTile, Progress, Chip } from './IOS';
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
  const progreso = gasto.totalCuotas > 0 ? gasto.cuotasPagadas / gasto.totalCuotas : 0;
  const completo = gasto.totalCuotas > 0 && gasto.cuotasPagadas === gasto.totalCuotas;
  const esPeriodico = (gasto.descripcion ?? '').startsWith('Pago periódico');
  const { icon, tint } = iconoDeGasto(gasto.concepto);
  const { esPersonal } = useAuth();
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
          <Text style={styles.fecha}>{fecha}</Text>
          {esPeriodico ? <Chip icon="repeat" text="Periódico" color={colors.secondaryLabel} /> : null}
          {gasto.pagadoPor ? <Chip icon="person" text={`Pagó ${gasto.pagadoPor.split(' ')[0]}`} color={colors.blue} /> : null}
          <View style={{ flex: 1 }} />
          {!esPersonal ? (
          <Chip
            text={completo ? 'Liquidado' : `${gasto.cuotasPagadas} de ${gasto.totalCuotas} pagadas`}
            color={completo ? colors.green : colors.blue}
          />
          ) : null}
        </View>
        {!esPersonal ? <Progress value={progreso} color={completo ? colors.green : colors.blue} height={4} /> : null}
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
