import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Animated, TextInput, KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './IOS';
import { colors, formatMoney, raisedShadow, type } from '../theme/ios';
import { leerMonto } from '../utils/reparto';

// NUEVO (mig3): las opciones del botón "…" de cada persona en "Entre".
// Poner cuánto paga, volver a parte igual y quitar o agregar a la cuenta, en una hoja que sube desde abajo.

type Props = {
  visible: boolean;
  nombre: string;
  enCuenta: boolean;
  montoFijo?: number;
  parteIgual?: number; // lo que le toca hoy, para sugerirlo
  hayOtrosFijos: boolean; // si otros tienen monto propio, a esta persona le toca parte de lo que queda
  puedeQuitar: boolean; // siempre debe quedar al menos uno en la cuenta
  onPonerMonto: (monto: number) => void;
  onParteIgual: () => void;
  onAlternar: () => void;
  onCerrar: () => void;
};

export const HojaMonto: React.FC<Props> = ({ visible, nombre, enCuenta, montoFijo, parteIgual, hayOtrosFijos, puedeQuitar, onPonerMonto, onParteIgual, onAlternar, onCerrar }) => {
  const insets = useSafeAreaInsets();
  const subir = useRef(new Animated.Value(400)).current;
  const [texto, setTexto] = useState('');
  const monto = leerMonto(texto);

  useEffect(() => {
    if (!visible) return;
    setTexto(montoFijo ? montoFijo.toFixed(2) : '');
    subir.setValue(400);
    Animated.spring(subir, { toValue: 0, friction: 9, tension: 80, useNativeDriver: true }).start();
  }, [visible]);

  const Opcion = ({ icono, titulo, color = colors.blue, onPress }: { icono: React.ComponentProps<typeof Ionicons>['name']; titulo: string; color?: string; onPress: () => void }) => (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.opcion, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icono} size={22} color={color} />
      <Text style={[styles.opcionTexto, { color }]}>{titulo}</Text>
    </Pressable>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCerrar}>
      <Pressable style={styles.fondo} onPress={onCerrar} accessibilityLabel="Cerrar" />
      <KeyboardAvoidingView behavior="padding" style={styles.contenedor} pointerEvents="box-none">
        <Animated.View style={[styles.hoja, raisedShadow, { paddingBottom: insets.bottom + 16, transform: [{ translateY: subir }] }]}>
          <View style={styles.asa} />
          <Text style={styles.titulo} numberOfLines={1}>{nombre}</Text>
          <Text style={styles.sub}>
            {montoFijo ? `Paga ${formatMoney(montoFijo)}.` : enCuenta ? `Hoy le toca ${formatMoney(parteIgual ?? 0)}${hayOtrosFijos ? ' de lo que queda.' : ', igual que a los demás.'}` : 'No está en esta cuenta.'}
          </Text>

          <Text style={styles.etiqueta}>Cuánto paga</Text>
          <View style={styles.campo}>
            <Text style={styles.signo}>$</Text>
            <TextInput
              value={texto}
              onChangeText={setTexto}
              placeholder={(parteIgual ?? 0).toFixed(2)}
              placeholderTextColor={colors.tertiaryLabel}
              keyboardType="decimal-pad"
              style={styles.input}
              autoFocus={false}
              returnKeyType="done"
              onSubmitEditing={() => monto && onPonerMonto(monto)}
            />
          </View>
          <View style={{ marginTop: 12 }}>
            <Button title="Poner este monto" onPress={() => monto && onPonerMonto(monto)} disabled={!monto} />
          </View>

          <View style={styles.separador} />
          {montoFijo ? <Opcion icono="refresh" titulo="Volver a parte igual" onPress={onParteIgual} /> : null}
          {enCuenta ? (
            puedeQuitar ? <Opcion icono="remove-circle-outline" titulo="Quitar de la cuenta" color={colors.red} onPress={onAlternar} /> : null
          ) : (
            <Opcion icono="add-circle-outline" titulo="Agregar a la cuenta (parte igual)" onPress={onAlternar} />
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fondo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)' },
  contenedor: { flex: 1, justifyContent: 'flex-end' },
  hoja: { backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 8, maxWidth: 560, alignSelf: 'center', width: '100%' },
  asa: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.fill, marginBottom: 14 },
  titulo: { ...type.title3, color: colors.label },
  sub: { ...type.subhead, color: colors.secondaryLabel, marginTop: 4 },
  etiqueta: { ...type.footnote, color: colors.secondaryLabel, marginTop: 18, marginBottom: 6, textTransform: 'uppercase' },
  campo: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.groupedBackground, borderRadius: 12, paddingHorizontal: 14 },
  signo: { fontSize: 22, fontWeight: '600', color: colors.secondaryLabel, marginRight: 4 },
  input: { flex: 1, fontSize: 22, fontWeight: '600', color: colors.label, paddingVertical: 12, fontVariant: ['tabular-nums'] },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginTop: 16, marginBottom: 4 },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  opcionTexto: { ...type.body },
});
