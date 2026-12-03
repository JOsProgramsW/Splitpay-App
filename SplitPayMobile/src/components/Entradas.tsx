import React from 'react';
import { View, TextInput, StyleSheet, Platform, TextInputProps } from 'react-native';
import { colors, radius, softShadow } from '../theme/ios';

// NUEVO (v8): campos limpios para crear cuenta, iniciar sesión y "¿Cómo te llamas?".
// Solo texto de ejemplo (sin etiqueta a la izquierda), agrupados en una tarjeta como en Ajustes de iOS.

export const GrupoEntradas: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const hijos = React.Children.toArray(children);
  return (
    <View style={[styles.tarjeta, softShadow]}>
      {hijos.map((h, i) => (
        <View key={i}>
          {i > 0 ? <View style={styles.separador} /> : null}
          {h}
        </View>
      ))}
    </View>
  );
};

export const Entrada = React.forwardRef<React.ComponentRef<typeof TextInput>, TextInputProps>(({ style, ...props }, ref) => (
  <TextInput
    ref={ref}
    placeholderTextColor={colors.tertiaryLabel}
    selectionColor={colors.blue}
    style={[styles.entrada, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null, style]}
    {...props}
  />
));
Entrada.displayName = 'Entrada';

const styles = StyleSheet.create({
  tarjeta: { backgroundColor: colors.card, borderRadius: radius.card },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginLeft: 16 },
  entrada: { height: 52, paddingHorizontal: 16, fontSize: 17, letterSpacing: -0.2, color: colors.label },
});
