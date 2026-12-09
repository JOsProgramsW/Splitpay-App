import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { recurrenteService } from '../services/recurrenteService';
import { gastoService } from '../services/gastoService';
import { Frecuencia } from '../types/recurrentes';
import { Ionicons } from '@expo/vector-icons';
import { Section, Field, Button, Segmented, IconTile } from '../components/IOS';
import { FormScroll } from '../components/Teclado'; // NUEVO (mig3): el teclado no tapa los campos
import { DateField } from '../components/DateField';
import { iconoDeGasto } from '../utils/iconos';
import { colors, type, formatMoney } from '../theme/ios';
import { hoyISO, esFechaValida, fechaLegible, aISO } from '../utils/fechas';
import { avisar } from '../utils/alerta';
import { leerMonto } from '../utils/reparto';

// NUEVO (pagos periódicos): alta de un gasto que se repite cada semana, quincena o mes.
// CAMBIO (mig2, frontend): se muestra cuánto le toca a cada quien y cuándo serán el primer y el segundo cobro,
// para que se entienda qué va a pasar antes de guardar.

// Siguiente fecha según la frecuencia (las mismas reglas que la API: +7 días, +15 días o +1 mes)
const siguienteFecha = (iso: string, frecuencia: Frecuencia) => {
  const [a, m, d] = iso.split('-').map(Number);
  const f = new Date(a, m - 1, d);
  if (frecuencia === 'Semanal') f.setDate(f.getDate() + 7);
  else if (frecuencia === 'Quincenal') f.setDate(f.getDate() + 15);
  else f.setMonth(f.getMonth() + 1);
  return aISO(f);
};

export default function CreateRecurringScreen() {
  const navigation = useNavigation<any>();
  const [concepto, setConcepto] = useState<string>((useRoute<any>().params?.concepto as string) ?? ''); // NUEVO (mig2): idea elegida en Periódicos
  const [monto, setMonto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [frecuencia, setFrecuencia] = useState<Frecuencia>('Mensual');
  const [fechaInicio, setFechaInicio] = useState(hoyISO());
  const [guardando, setGuardando] = useState(false);
  const [miembros, setMiembros] = useState(0); // NUEVO (mig2): para calcular cuánto le toca a cada quien

  useEffect(() => {
    gastoService.obtenerResumenGrupo().then((r) => setMiembros(r.totalMiembros)).catch(() => {});
  }, []);

  const montoNum = leerMonto(monto) ?? 0;
  const periodo = frecuencia === 'Semanal' ? 'semana' : frecuencia === 'Quincenal' ? 'quincena' : 'mes';

  const guardar = async () => {
    if (!concepto.trim()) return avisar('Falta el concepto', 'Escribe qué se paga, por ejemplo "Renta".');
    if (montoNum <= 0) return avisar('Revisa el monto', 'Escribe una cantidad válida mayor a cero, con hasta dos decimales.');
    if (!esFechaValida(fechaInicio)) return avisar('Fecha no válida', 'Elige la fecha del primer cobro en el calendario.');

    try {
      setGuardando(true);
      await recurrenteService.crear({
        concepto: concepto.trim(),
        descripcion: descripcion.trim() || undefined,
        montoTotal: montoNum,
        frecuencia,
        fechaInicio,
      });
      avisar('Listo', `Se recordará cada ${periodo}, empezando el ${fechaLegible(fechaInicio)}. Registra el pago cuando lo hagas.`);
      navigation.goBack();
    } catch (error: any) {
      avisar('Error', error.response?.data?.mensaje || 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <FormScroll style={styles.container} contentContainerStyle={{ paddingVertical: 20 }} keyboardShouldPersistTaps="handled">
      {/* CAMBIO (iOS v2): vista previa con icono según el concepto */}
      <View style={styles.cabecera}>
        <IconTile {...iconoDeGasto(concepto)} size={60} />
        <Text style={styles.cabeceraTitulo} numberOfLines={1}>{concepto.trim() || 'Nuevo pago periódico'}</Text>
        <View style={styles.cabeceraFila}>
          <Ionicons name="repeat" size={15} color={colors.blue} />
          <Text style={styles.cabeceraSub}>Cada {periodo}</Text>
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

      <Section
        title="Primer cobro"
        index={2}
        footer={
          esFechaValida(fechaInicio)
            ? `El siguiente será el ${fechaLegible(siguienteFecha(fechaInicio, frecuencia))}. Registra el gasto cuando hayas pagado.`
            : undefined
        }
      >
        {/* CAMBIO: calendario en lugar de escribir AAAA-MM-DD */}
        <DateField label="Fecha" value={fechaInicio} onChange={setFechaInicio} />
      </Section>

      {/* NUEVO (mig2): vista previa del reparto, igual que en Nuevo gasto */}
      <Section title="Cada periodo" index={3} footer={miembros > 0 ? `Se divide entre ${miembros} ${miembros === 1 ? 'miembro' : 'miembros'} del grupo.` : undefined}>
        <View style={styles.preview}>
          <Text style={styles.previewMonto}>{formatMoney(miembros > 0 ? montoNum / miembros : montoNum)}</Text>
          <Text style={styles.previewDetalle}>por persona cada {periodo}</Text>
        </View>
      </Section>

      <View style={{ paddingHorizontal: 16 }}>
        <Button title="Programar pago" onPress={guardar} loading={guardando} />
      </View>
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  cabecera: { alignItems: 'center', marginBottom: 22, gap: 8 },
  cabeceraTitulo: { ...type.title2, color: colors.label, paddingHorizontal: 30 },
  cabeceraFila: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cabeceraSub: { ...type.subhead, color: colors.blue, fontWeight: '600' },
  preview: { alignItems: 'center', paddingVertical: 16 },
  previewMonto: { fontSize: 34, fontWeight: '800', letterSpacing: -1, color: colors.blue, fontVariant: ['tabular-nums'] },
  previewDetalle: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
});
