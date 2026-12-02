import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { gastoService } from '../services/gastoService';
import { GastoResponse } from '../types/gastos';
import { ExpenseCard } from '../components/ExpenseCard';
import { Section, Segmented } from '../components/IOS';
import { colors, type } from '../theme/ios';

// CAMBIO (iOS): filtros con control segmentado y lista agrupada.
export default function ExpensesListScreen() {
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
      refreshControl={<RefreshControl refreshing={cargando && gastos.length > 0} onRefresh={cargarGastos} />}
    >
      <View style={styles.filtros}>
        <Segmented options={['Todos', 'Pendientes'] as const} value={filtro} onChange={setFiltro} />
      </View>

      {cargando && gastos.length === 0 ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : gastos.length === 0 ? (
        <Text style={styles.vacio}>No hay gastos registrados en esta categoría.</Text>
      ) : (
        <Section footer={`${gastos.length} ${gastos.length === 1 ? 'gasto' : 'gastos'}`}>
          {gastos.map((g) => (
            <ExpenseCard key={g.gastoId} gasto={g} />
          ))}
        </Section>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  filtros: { marginHorizontal: 16, marginVertical: 12 },
  vacio: { ...type.subhead, textAlign: 'center', color: colors.secondaryLabel, marginTop: 40 },
});
