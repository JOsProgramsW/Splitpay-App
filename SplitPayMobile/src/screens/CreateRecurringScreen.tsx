import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { recurrenteService } from '../services/recurrenteService';
import { Frecuencia } from '../types/recurrentes';
import { Ionicons } from '@expo/vector-icons';
import { Section, Field, Button, Segmented, IconTile } from '../components/IOS';
import { DateField } from '../components/DateField';
import { iconoDeGasto } from '../utils/iconos';
import { colors, type } from '../theme/ios';
import { hoyISO, esFechaValida } from '../utils/fechas';
import { avisar } from '../utils/alerta';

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
    if (!concepto.trim()) return avisar('Validación', 'Ingresa el concepto.');
    if (montoNum <= 0) return avisar('Validación', 'El monto debe ser mayor a $0.00.');
    if (!esFechaValida(fechaInicio)) return avisar('Validación', 'La fecha debe tener el formato AAAA-MM-DD.');

    try {
      setGuardando(true);
      await recurrenteService.crear({
        concepto: concepto.trim(),
        descripcion: descripcion.trim() || undefined,
        montoTotal: montoNum,
        frecuencia,
        fechaInicio,
      });
      avisar('Listo', 'Pago periódico programado.');
      navigation.goBack();
    } catch (error: any) {
      avisar('Error', error.response?.data?.mensaje || 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingVertical: 20 }} keyboardShouldPersistTaps="handled">
      {/* CAMBIO (iOS v2): vista previa con icono según el concepto */}
      <View style={styles.cabecera}>
        <IconTile {...iconoDeGasto(concepto)} size={60} />
        <Text style={styles.cabeceraTitulo} numberOfLines={1}>{concepto.trim() || 'Nuevo pago periódico'}</Text>
        <View style={styles.cabeceraFila}>
          <Ionicons name="repeat" size={15} color={colors.orange} />
          <Text style={styles.cabeceraSub}>Cada {frecuencia === 'Semanal' ? 'semana' : frecuencia === 'Quincenal' ? 'quincena' : 'mes'}</Text>
        </View>
      </View>

      <Section title="Pago">
        <Field label="Concepto" placeholder="Ej. Renta" value={concepto} onChangeText={setConcepto} />
        <Field label="Monto" placeholder="$0.00" keyboardType="decimal-pad" value={monto} onChangeText={setMonto} />
        <Field label="Notas" placeholder="Opcional" value={descripcion} onChangeText={setDescripcion} />
      </Section>

      <Section title="Repetir cada" index={1}>
        <View style={{ padding: 8 }}>
          <Segmented
            options={['Semanal', 'Quincenal', 'Mensual'] as const}
            labels={{ Semanal: 'Semana', Quincenal: 'Quincena', Mensual: 'Mes' }}
            value={frecuencia}
            onChange={setFrecuencia}
          />
        </View>
      </Section>

      <Section title="Primer cobro" index={2} footer="Si la fecha es hoy o ya pasó, el gasto se genera de inmediato.">
        {/* CAMBIO: calendario en lugar de escribir AAAA-MM-DD */}
        <DateField label="Fecha" value={fechaInicio} onChange={setFechaInicio} />
      </Section>

      <View style={{ paddingHorizontal: 16 }}>
        <Button title="Programar pago" onPress={guardar} loading={guardando} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  cabecera: { alignItems: 'center', marginBottom: 22, gap: 8 },
  cabeceraTitulo: { ...type.title2, color: colors.label, paddingHorizontal: 30 },
  cabeceraFila: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cabeceraSub: { ...type.subhead, color: colors.orange, fontWeight: '600' },
});
