import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button, FadeIn, IconName, IconTile } from './IOS';
import { colors, softShadow, type } from '../theme/ios';

type Props = {
  icono: IconName;
  titulo: string;
  texto: string;
  accion?: { titulo: string; onPress: () => void };
};

export function EstadoVacio({ icono, titulo, texto, accion }: Props) {
  return (
    <FadeIn style={[styles.tarjeta, softShadow]}>
      <IconTile icon={icono} tint="blue" size={52} />
      <Text style={styles.titulo}>{titulo}</Text>
      <Text style={styles.texto}>{texto}</Text>
      {accion ? <Button title={accion.titulo} icon="add" onPress={accion.onPress} style={styles.boton} /> : null}
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  tarjeta: { marginHorizontal: 16, marginBottom: 22, padding: 24, alignItems: 'center', backgroundColor: colors.card, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  titulo: { ...type.headline, color: colors.label, textAlign: 'center', marginTop: 14 },
  texto: { ...type.subhead, color: colors.secondaryLabel, textAlign: 'center', marginTop: 6, lineHeight: 21 },
  boton: { alignSelf: 'stretch', marginTop: 20 },
});
