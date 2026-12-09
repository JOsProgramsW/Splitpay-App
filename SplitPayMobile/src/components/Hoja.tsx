import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Animated, KeyboardAvoidingView, TextInput, TextInputProps, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, raisedShadow, type } from '../theme/ios';

// NUEVO (mig4): hoja que sube desde abajo con título y botón para cerrar.
// La usan "Nuevo grupo", "Unirme a un grupo", "Editar grupo" e "Invitar".

type Props = {
  visible: boolean;
  titulo: string;
  onCerrar: () => void;
  children: React.ReactNode;
};

export const Hoja: React.FC<Props> = ({ visible, titulo, onCerrar, children }) => {
  const insets = useSafeAreaInsets();
  const subir = useRef(new Animated.Value(500)).current;

  useEffect(() => {
    if (!visible) return;
    subir.setValue(500);
    Animated.spring(subir, { toValue: 0, friction: 9, tension: 80, useNativeDriver: true }).start();
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCerrar}>
      <Pressable style={styles.fondo} onPress={onCerrar} accessibilityLabel="Cerrar" />
      <KeyboardAvoidingView behavior="padding" style={styles.contenedor} pointerEvents="box-none">
        <Animated.View style={[styles.hoja, raisedShadow, { paddingBottom: insets.bottom + 20, transform: [{ translateY: subir }] }]}>
          <View style={styles.asa} />
          <View style={styles.encabezado}>
            <Text style={styles.titulo} accessibilityRole="header">
              {titulo}
            </Text>
            <Pressable onPress={onCerrar} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cerrar" style={styles.cerrar}>
              <Ionicons name="close" size={18} color={colors.secondaryLabel} />
            </Pressable>
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// Campo grande de una sola línea para las hojas
export const CampoHoja: React.FC<TextInputProps & { etiqueta: string }> = ({ etiqueta, style, ...props }) => (
  <TextInput
    accessibilityLabel={etiqueta}
    placeholder={etiqueta}
    placeholderTextColor={colors.tertiaryLabel}
    selectionColor={colors.blue}
    style={[styles.campo, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null, style]}
    {...props}
  />
);

const styles = StyleSheet.create({
  fondo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)' },
  contenedor: { flex: 1, justifyContent: 'flex-end' },
  hoja: { backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 8, maxWidth: 560, alignSelf: 'center', width: '100%', gap: 14 },
  asa: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.fill },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 32 },
  titulo: { ...type.headline, color: colors.label },
  cerrar: { position: 'absolute', right: 0, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.tertiaryFill, alignItems: 'center', justifyContent: 'center' },
  campo: { ...type.body, color: colors.label, backgroundColor: colors.groupedBackground, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13 },
});
