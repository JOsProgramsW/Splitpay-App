import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { gastoService } from '../services/gastoService';
import { GastoResponse } from '../types/gastos';
import { ExpenseCard } from '../components/ExpenseCard';
import { Section, Segmented, FadeIn, IconTile, Pressy } from '../components/IOS';
import { colors, type } from '../theme/ios';

// CAMBIO (iOS): filtros con control segmentado y lista agrupada.
// CAMBIO (iOS v2): entrada animada y estado vacío ilustrado.
export default function ExpensesListScreen() {
  const navigation = useNavigation<any>();
  const [gastos, setGastos] = useState<GastoResponse[]>([]);
  const [filtro, setFiltro] = useState<'Todos' | 'Pendientes'>('Todos');
  const [cargando, setCargando] = useState(true);

  const cargarGastos = async () => {
    try {
      setCargando(true);
      const data = await gastoService.listarGastos(filtro);
      setGastos(data);
    } catch (error) {
      console.error('Error al cargar gastos:', error);
    } finally {
      setCargando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargarGastos();
    }, [filtro])
  );

  return (
    <ScrollView
      style={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={cargando && gastos.length > 0} onRefresh={cargarGastos} tintColor={colors.blue} />}
    >
      <View style={styles.filtros}>
        <Segmented options={['Todos', 'Pendientes'] as const} value={filtro} onChange={setFiltro} />
      </View>

      {cargando && gastos.length === 0 ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : gastos.length === 0 ? (
        <FadeIn style={styles.vacioBox}>
          <IconTile icon={filtro === 'Pendientes' ? 'checkmark' : 'receipt'} tint={filtro === 'Pendientes' ? 'green' : 'gray'} size={60} />
          <Text style={styles.vacioTitulo}>{filtro === 'Pendientes' ? 'Todo liquidado' : 'Sin gastos todavía'}</Text>
          <Text style={styles.vacio}>
            {filtro === 'Pendientes' ? 'No tienes cuotas pendientes en este grupo.' : 'Cuando se registre un gasto aparecerá aquí.'}
          </Text>
        </FadeIn>
      ) : (
        <Section index={1} footer={`${gastos.length} ${gastos.length === 1 ? 'gasto' : 'gastos'}`}>
          {gastos.map((g) => (
            // NUEVO: al tocar un gasto se abre su detalle (cuotas y pagos)
            <Pressy key={g.gastoId} onPress={() => navigation.navigate('ExpenseDetail', { gastoId: g.gastoId })} escala={0.985} atenuar>
              <ExpenseCard gasto={g} />
            </Pressy>
          ))}
        </Section>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  filtros: { marginHorizontal: 16, marginVertical: 12 },
  vacioBox: { alignItems: 'center', marginTop: 60, paddingHorizontal: 40 },
  vacioTitulo: { ...type.title3, color: colors.label, marginTop: 16 },
  vacio: { ...type.subhead, textAlign: 'center', color: colors.secondaryLabel, marginTop: 4 },
});
