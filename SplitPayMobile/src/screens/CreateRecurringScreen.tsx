import React, { useState } from 'react';
import { View, StyleSheet, Alert, ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { recurrenteService } from '../services/recurrenteService';
import { Frecuencia } from '../types/recurrentes';
import { Section, Field, Button, Segmented } from '../components/IOS';
import { colors } from '../theme/ios';
import { hoyISO, esFechaValida } from '../utils/fechas';

// NUEVO (pagos periódicos): alta de un gasto que se repite cada semana, quincena o mes.
export default function CreateRecurringScreen() {
  const navigation = useNavigation<any>();
  const [concepto, setConcepto] = useState('');
  const [monto, setMonto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [frecuencia, setFrecuencia] = useState<Frecuencia>('Mensual');
  const [fechaInicio, setFechaInicio] = useState(hoyISO());
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    const montoNum = parseFloat(monto) || 0;
    if (!concepto.trim()) return Alert.alert('Validación', 'Ingresa el concepto.');
    if (montoNum <= 0) return Alert.alert('Validación', 'El monto debe ser mayor a $0.00.');
    if (!esFechaValida(fechaInicio)) return Alert.alert('Validación', 'La fecha debe tener el formato AAAA-MM-DD.');

    try {
      setGuardando(true);
      await recurrenteService.crear({
        concepto: concepto.trim(),
        descripcion: descripcion.trim() || undefined,
        montoTotal: montoNum,
        frecuencia,
        fechaInicio,
      });
      Alert.alert('Listo', 'Pago periódico programado.', [{ text: 'Aceptar', onPress: () => navigation.goBack() }]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.mensaje || 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingVertical: 20 }} keyboardShouldPersistTaps="handled">
      <Section title="Pago">
        <Field label="Concepto" placeholder="Ej. Renta" value={concepto} onChangeText={setConcepto} />
        <Field label="Monto" placeholder="$0.00" keyboardType="decimal-pad" value={monto} onChangeText={setMonto} />
        <Field label="Notas" placeholder="Opcional" value={descripcion} onChangeText={setDescripcion} />
      </Section>

      <Section title="Repetir cada">
        <View style={{ padding: 8 }}>
          <Segmented
            options={['Semanal', 'Quincenal', 'Mensual'] as const}
            labels={{ Semanal: 'Semana', Quincenal: 'Quincena', Mensual: 'Mes' }}
            value={frecuencia}
            onChange={setFrecuencia}
          />
        </View>
      </Section>

      <Section title="Primer cobro" footer="Si la fecha es hoy o ya pasó, el gasto se genera de inmediato.">
        <Field label="Fecha" placeholder="AAAA-MM-DD" value={fechaInicio} onChangeText={setFechaInicio} />
      </Section>

      <View style={{ paddingHorizontal: 16 }}>
        <Button title="Programar pago" onPress={guardar} loading={guardando} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
});
