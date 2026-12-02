import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GastoResponse } from '../types/gastos';
import { colors, type, formatMoney } from '../theme/ios';

interface Props {
  gasto: GastoResponse;
}

// CAMBIO (iOS): ahora es una celda de lista (se coloca dentro de <Section>),
// con barra de progreso delgada estilo iOS y colores de sistema.
export const ExpenseCard: React.FC<Props> = ({ gasto }) => {
  const progreso = gasto.totalCuotas > 0 ? (gasto.cuotasPagadas / gasto.totalCuotas) * 100 : 0;
  const completo = gasto.totalCuotas > 0 && gasto.cuotasPagadas === gasto.totalCuotas;
  const esPeriodico = (gasto.descripcion ?? '').startsWith('Pago periódico');
  const fechaFormateada = new Date(gasto.fechaGasto).toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.concepto} numberOfLines={1}>
            {esPeriodico ? '↻ ' : ''}
            {gasto.concepto}
          </Text>
          <Text style={styles.fecha}>{fechaFormateada}</Text>
        </View>
        <Text style={styles.monto}>{formatMoney(gasto.montoTotal)}</Text>
      </View>

      {gasto.descripcion ? (
        <Text style={styles.descripcion} numberOfLines={2}>
          {gasto.descripcion}
        </Text>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.barraFondo}>
          <View
            style={[
              styles.barraRelleno,
              { width: `${progreso}%`, backgroundColor: completo ? colors.green : colors.blue },
            ]}
          />
        </View>
        <Text style={styles.progresoTexto}>
          {gasto.cuotasPagadas}/{gasto.totalCuotas}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { paddingVertical: 12, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  concepto: { ...type.headline, color: colors.label },
  fecha: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
  monto: { ...type.headline, color: colors.label, fontVariant: ['tabular-nums'] },
  descripcion: { ...type.subhead, color: colors.secondaryLabel, marginTop: 4 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  barraFondo: { flex: 1, height: 4, backgroundColor: colors.fill, borderRadius: 2, overflow: 'hidden' },
  barraRelleno: { height: '100%', borderRadius: 2 },
  progresoTexto: { ...type.caption, color: colors.secondaryLabel, fontVariant: ['tabular-nums'] },
});
