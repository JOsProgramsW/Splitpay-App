import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme/ios';

interface Props {
  estado: string;
}

// CAMBIO (iOS): colores de sistema iOS con fondo "tinted" (mismo color al 15%)
export const StatusBadge: React.FC<Props> = ({ estado }) => {
  const getEstilo = () => {
    switch (estado) {
      case 'Pagado':
        return { bg: '#34C75926', text: '#248A3D', label: 'Pagado' };
      case 'EnRevision':
        return { bg: '#FF950026', text: '#C93400', label: 'En revisión' };
      default:
        return { bg: '#FF3B301F', text: colors.red, label: 'Pendiente' };
    }
  };

  const estilo = getEstilo();

  return (
    <View style={[styles.badge, { backgroundColor: estilo.bg }]}>
      <Text style={[styles.text, { color: estilo.text }]}>{estilo.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
