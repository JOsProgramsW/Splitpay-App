import React from 'react';
import { ScrollView, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Hoja } from './Hoja';
import { categorias } from '../utils/iconos';
import { colors, type } from '../theme/ios';

export function SelectorCategoria({ visible, valor, onElegir, onCerrar }: {
  visible: boolean; valor: string; onElegir: (valor: string) => void; onCerrar: () => void;
}) {
  return <Hoja visible={visible} titulo="Categoría" onCerrar={onCerrar}>
    <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
      {['Automática', ...categorias].map((nombre) => {
        const seleccionada = valor === (nombre === 'Automática' ? '' : nombre);
        return <Pressable key={nombre} accessibilityRole="radio" accessibilityState={{ checked: seleccionada }}
          onPress={() => { onElegir(nombre === 'Automática' ? '' : nombre); onCerrar(); }} style={styles.fila}>
          <Text style={styles.texto}>{nombre}</Text>
          {seleccionada ? <Ionicons name="checkmark" size={21} color={colors.blue} /> : null}
        </Pressable>;
      })}
    </ScrollView>
  </Hoja>;
}

const styles = StyleSheet.create({
  fila: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.separator },
  texto: { ...type.body, color: colors.label },
});
