import React, { useState, useCallback, useLayoutEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch, Alert, Pressable, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { recurrenteService } from '../services/recurrenteService';
import { GastoRecurrente } from '../types/recurrentes';
import { Section } from '../components/IOS';
import { colors, type, formatMoney } from '../theme/ios';

// NUEVO (pagos periódicos): lista de gastos que se repiten. El admin puede pausarlos (switch),
// eliminarlos (mantener presionado) y crear nuevos (botón "+" del encabezado).
export default function RecurringPaymentsScreen() {
  const { esAdmin } = useAuth();
  const navigation = useNavigation<any>();
  const [lista, setLista] = useState<GastoRecurrente[]>([]);
  const [cargando, setCargando] = useState(true);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: esAdmin
        ? () => (
            <Pressable onPress={() => navigation.navigate('CreateRecurring')} hitSlop={10}>
              <Text style={styles.headerBtn}>+</Text>
            </Pressable>
          )
        : undefined,
    });
  }, [navigation, esAdmin]);

  const cargar = async () => {
    try {
      setCargando(true);
      setLista(await recurrenteService.listar());
    } catch (error) {
      console.error('Error al cargar pagos periódicos:', error);
    } finally {
      setCargando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [])
  );

  const alternar = async (r: GastoRecurrente, activo: boolean) => {
    try {
      await recurrenteService.cambiarEstado(r.recurrenteId, activo);
      setLista((prev) => prev.map((x) => (x.recurrenteId === r.recurrenteId ? { ...x, activo } : x)));
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.mensaje || 'No se pudo actualizar.');
    }
  };

  const eliminar = (r: GastoRecurrente) => {
    if (!esAdmin) return;
    Alert.alert('Eliminar pago periódico', `"${r.concepto}" dejará de generarse. Los gastos ya creados se conservan.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await recurrenteService.eliminar(r.recurrenteId);
          cargar();
        },
      },
    ]);
  };

  const fecha = (iso: string) =>
    new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <ScrollView
      style={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} />}
    >
      {lista.length === 0 && !cargando ? (
        <Text style={styles.vacio}>
          No hay pagos periódicos.{esAdmin ? '\nToca "+" para agregar renta, internet, luz, etc.' : ''}
        </Text>
      ) : (
        <Section
          footer={
            esAdmin
              ? 'Cada pago se genera automáticamente como gasto en su fecha. Mantén presionado para eliminar.'
              : 'Cada pago se genera automáticamente como gasto en su fecha.'
          }
        >
          {lista.map((r) => (
            <Pressable key={r.recurrenteId} onLongPress={() => eliminar(r)} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.titulo, !r.activo && { color: colors.secondaryLabel }]}>{r.concepto}</Text>
                <Text style={styles.sub}>
                  {formatMoney(r.montoTotal)} · {r.frecuencia}
                </Text>
                <Text style={styles.sub}>{r.activo ? `Próximo: ${fecha(r.proximaFecha)}` : 'En pausa'}</Text>
              </View>
              <Switch
                value={r.activo}
                disabled={!esAdmin}
                onValueChange={(v) => alternar(r, v)}
                trackColor={{ true: colors.green, false: colors.fill }}
              />
            </Pressable>
          ))}
        </Section>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground, paddingTop: 12 },
  headerBtn: { fontSize: 28, color: colors.blue, fontWeight: '400' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, gap: 12 },
  titulo: { ...type.headline, color: colors.label },
  sub: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
  vacio: { ...type.subhead, textAlign: 'center', color: colors.secondaryLabel, marginTop: 60, lineHeight: 22 },
});
