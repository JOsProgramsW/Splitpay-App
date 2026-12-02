import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, ScrollView } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { gastoService } from '../services/gastoService';
import { Section, Field, Button } from '../components/IOS';
import { colors, type, formatMoney } from '../theme/ios';

type Props = NativeStackScreenProps<any, 'CreateExpense'>;

// CAMBIO (iOS): formulario agrupado; la lógica de guardado es la misma.
export default function CreateExpenseScreen({ navigation, route }: Props) {
  const totalMiembros: number = route.params?.totalMiembros || 1;

  const [concepto, setConcepto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [montoTotal, setMontoTotal] = useState('');
  const [guardando, setGuardando] = useState(false);

  const montoNumerico = parseFloat(montoTotal) || 0;
  const cuotaEstimada = totalMiembros > 0 ? montoNumerico / totalMiembros : 0;

  const handleGuardar = async () => {
    if (!concepto.trim()) {
      Alert.alert('Validación', 'Ingresa el concepto del gasto.');
      return;
    }
    if (montoNumerico <= 0) {
      Alert.alert('Validación', 'El monto total debe ser mayor a $0.00.');
      return;
    }

    try {
      setGuardando(true);
      await gastoService.crearGasto({
        concepto: concepto.trim(),
        descripcion: descripcion.trim() || undefined,
        montoTotal: montoNumerico,
      });
      Alert.alert('Listo', 'Gasto registrado y cuotas asignadas equitativamente.', [
        { text: 'Aceptar', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.mensaje || 'No se pudo registrar el gasto.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingVertical: 20 }} keyboardShouldPersistTaps="handled">
      <Section title="Gasto">
        <Field label="Concepto" placeholder="Ej. Recibo de luz CFE" value={concepto} onChangeText={setConcepto} />
        <Field label="Monto" placeholder="$0.00" keyboardType="decimal-pad" value={montoTotal} onChangeText={setMontoTotal} />
        <Field label="Notas" placeholder="Opcional" multiline value={descripcion} onChangeText={setDescripcion} />
      </Section>

      <Section title="Prorrateo automático" footer={`Se dividirá entre ${totalMiembros} ${totalMiembros === 1 ? 'miembro' : 'miembros'}.`}>
        <View style={styles.preview}>
          <Text style={styles.previewMonto}>{formatMoney(cuotaEstimada)}</Text>
          <Text style={styles.previewDetalle}>por persona</Text>
        </View>
      </Section>

      <View style={{ paddingHorizontal: 16 }}>
        <Button title="Guardar y asignar cuotas" onPress={handleGuardar} loading={guardando} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  preview: { alignItems: 'center', paddingVertical: 18 },
  previewMonto: { fontSize: 34, fontWeight: '700', color: colors.blue, fontVariant: ['tabular-nums'] },
  previewDetalle: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
});
