import React from 'react';
import { Pressable, StyleSheet, Platform, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, type } from '../theme/ios';
import { IconName } from '../components/IOS';

// NUEVO (mig4): botón de ícono para el encabezado (la flecha de atrás a la izquierda, invitar a la derecha).
// Solo el ícono azul, con 44 pt para tocarlo fácil.
// CAMBIO: con `texto` se ve el ícono y una palabra (ej. «Invitar»), para que se entienda sin adivinar.
export function BotonEncabezado({ icono, etiqueta, onPress, lado = 'derecha', tamano = 24, texto }: {
  icono: IconName;
  etiqueta: string;
  onPress: () => void;
  lado?: 'izquierda' | 'derecha';
  tamano?: number;
  texto?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [styles.boton, texto ? styles.conTexto : null, lado === 'izquierda' ? styles.izquierda : styles.derecha, pressed && { opacity: 0.5 }]}
    >
      <Ionicons name={icono} size={texto ? 20 : tamano} color={colors.blue} />
      {texto ? <Text style={styles.texto}>{texto}</Text> : null}
    </Pressable>
  );
}

const web = Platform.OS === 'web';
const styles = StyleSheet.create({
  boton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  izquierda: { marginLeft: web ? 4 : -10 },
  derecha: { marginRight: web ? 4 : -10 },
  conTexto: { width: 'auto', flexDirection: 'row', gap: 5, paddingHorizontal: 8 },
  texto: { ...type.body, color: colors.blue },
});
