import React from 'react';
import { Pressable, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/ios';
import { IconName } from '../components/IOS';

// NUEVO (mig4): botón de ícono para el encabezado (la flecha de atrás a la izquierda, invitar a la derecha).
// Solo el ícono azul, con 44 pt para tocarlo fácil.
export function BotonEncabezado({ icono, etiqueta, onPress, lado = 'derecha', tamano = 24 }: {
  icono: IconName;
  etiqueta: string;
  onPress: () => void;
  lado?: 'izquierda' | 'derecha';
  tamano?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [styles.boton, lado === 'izquierda' ? styles.izquierda : styles.derecha, pressed && { opacity: 0.5 }]}
    >
      <Ionicons name={icono} size={tamano} color={colors.blue} />
    </Pressable>
  );
}

const web = Platform.OS === 'web';
const styles = StyleSheet.create({
  boton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  izquierda: { marginLeft: web ? 4 : -10 },
  derecha: { marginRight: web ? 4 : -10 },
});
