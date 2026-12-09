
import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';

import {
  obtenerAviso,
  suscribirAvisos,
  cerrarAviso,
} from '../utils/alerta';

import type { AlertDialog } from '../utils/alerta';

import { colors } from '../theme/ios';



export default function AlertHost() {
  const [alerta, setAlerta] = useState<AlertDialog | null>(null);

  useEffect(() => {
    const actualizar = () => setAlerta(obtenerAviso());

    const cancelar = suscribirAvisos(actualizar);
    actualizar();

    return cancelar;
  }, []);

  if (!alerta) return null;

  // CAMBIO (mig4): con dos botones van lado a lado; con tres o más, uno debajo de otro (como en iOS)
  const doble = alerta.botones.length === 2;

  return (
    <Modal
      visible={!!alerta}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => cerrarAviso(false)}
    >
      <View style={styles.fondo}>
        <View
          style={styles.tarjeta}
          accessibilityRole="alert"
          accessibilityViewIsModal
        >
          <View style={styles.contenido}>
            <Text style={styles.titulo}>
              {alerta.titulo}
            </Text>

            {!!alerta.mensaje && (
              <Text style={styles.mensaje}>
                {alerta.mensaje}
              </Text>
            )}
          </View>

          <ScrollView
            style={styles.botones}
            contentContainerStyle={doble && styles.botonesDobles}
            bounces={false}
          >
            {alerta.botones.map((boton, index) => (
              <Pressable
                key={`${boton.text}-${index}`}
                onPress={() => cerrarAviso(index)}
                style={({ pressed }) => [
                  styles.boton,
                  doble && styles.botonDoble,
                  index > 0 && doble && styles.botonDerecho,
                  index > 0 && !doble && styles.botonAbajo,
                  pressed && styles.botonPresionado,
                ]}
                accessibilityRole="button"
                accessibilityLabel={boton.text}
              >
                <Text
                  style={[
                    styles.textoBoton,
                    boton.destructive && styles.textoDestructivo,
                  ]}
                >
                  {boton.text}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },

  tarjeta: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOpacity: 0.22,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 8 },
      },
      android: {
        elevation: 12,
      },
      default: {},
    }),
  },

  contenido: {
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 20,
    alignItems: 'center',
  },

  titulo: {
    color: colors.label,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: -0.2,
  },

  mensaje: {
    color: colors.secondaryLabel,
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
  },

  botones: {
    flexGrow: 0,
    maxHeight: 380,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },

  botonesDobles: {
    flexDirection: 'row',
  },

  boton: {
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },

  botonDoble: {
    flex: 1,
  },

  botonDerecho: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.separator,
  },

  botonAbajo: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },

  botonPresionado: {
    backgroundColor: '#E5E5EA',
  },

  textoBoton: {
    color: colors.blue,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },

  textoDestructivo: {
    color: colors.red,
  },
});
