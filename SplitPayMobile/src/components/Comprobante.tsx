import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image, Modal, ActivityIndicator, Pressable, useWindowDimensions } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Button, Pressy } from './IOS';
import { colors, type } from '../theme/ios';
import { cuotaService } from '../services/cuotaService';
import { avisar, mensajeDeError } from '../utils/alerta';

// NUEVO (mig2): comprobante de pago opcional.
// Método simple: se elige una foto (captura de la transferencia, foto del ticket), se reduce a 1000 px de ancho
// en JPEG y se manda como texto ("data:image/jpeg;base64,...") junto con el aviso de pago. Pesa unos 100–200 KB.

const ANCHO_MAX = 1000;

// Abre la galería y regresa la foto ya reducida, o null si se canceló
export async function elegirComprobante(): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 1 });
  if (r.canceled || !r.assets?.length) return null;
  const foto = r.assets[0];
  const ctx = ImageManipulator.manipulate(foto.uri);
  if (foto.width > ANCHO_MAX) ctx.resize({ width: ANCHO_MAX });
  const imagen = await ctx.renderAsync();
  const guardada = await imagen.saveAsync({ format: SaveFormat.JPEG, compress: 0.6, base64: true });
  return guardada.base64 ? `data:image/jpeg;base64,${guardada.base64}` : null;
}

// Botón "Adjuntar comprobante" y, si ya hay uno, la miniatura con "Quitar"
export function AdjuntarComprobante({ valor, onCambiar }: { valor: string | null; onCambiar: (v: string | null) => void }) {
  const [cargando, setCargando] = useState(false);

  const elegir = async () => {
    try {
      setCargando(true);
      const foto = await elegirComprobante();
      if (foto) onCambiar(foto);
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'No se pudo abrir la foto.'));
    } finally {
      setCargando(false);
    }
  };

  if (!valor)
    return <Button title="Adjuntar comprobante (opcional)" variant="gray" size="medium" icon="image-outline" onPress={elegir} loading={cargando} />;

  return (
    <View style={styles.adjunto}>
      <Image source={{ uri: valor }} style={styles.miniatura} />
      <View style={{ flex: 1 }}>
        <Text style={styles.adjuntoTitulo}>Comprobante listo</Text>
        <Text style={styles.adjuntoSub}>Se enviará con tu aviso de pago</Text>
      </View>
      <Button title="Quitar" variant="plain" size="small" color={colors.red} onPress={() => onCambiar(null)} />
    </View>
  );
}

// Ventana que descarga y muestra la foto del comprobante de una cuota
export function VerComprobante({ cuotaId, onCerrar }: { cuotaId: number | null; onCerrar: () => void }) {
  const [foto, setFoto] = useState<string | null>(null);
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    if (cuotaId == null) return setFoto(null);
    cuotaService
      .comprobante(cuotaId)
      .then(setFoto)
      .catch((error) => {
        avisar('No se pudo', mensajeDeError(error, 'No se pudo cargar el comprobante.'));
        onCerrar();
      });
  }, [cuotaId]);

  const ancho = Math.min(width - 32, 520);
  return (
    <Modal transparent visible={cuotaId != null} animationType="fade" onRequestClose={onCerrar}>
      <Pressable style={styles.fondo} onPress={onCerrar} accessible={false}>
        <View style={[styles.tarjeta, { width: ancho }]}>
          <Text style={styles.titulo}>Comprobante de pago</Text>
          {foto ? (
            <Image source={{ uri: foto }} style={{ width: ancho - 32, height: Math.min(height * 0.65, 640) }} resizeMode="contain" />
          ) : (
            <ActivityIndicator style={{ marginVertical: 60 }} />
          )}
          <Pressy onPress={onCerrar} style={styles.cerrar}>
            <Text style={styles.cerrarTexto}>Cerrar</Text>
          </Pressy>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  adjunto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.tertiaryFill,
  },
  miniatura: { width: 48, height: 48, borderRadius: 8, backgroundColor: colors.fill },
  adjuntoTitulo: { ...type.subhead, fontWeight: '600', color: colors.label },
  adjuntoSub: { ...type.footnote, color: colors.secondaryLabel },
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  tarjeta: { backgroundColor: colors.card, borderRadius: 20, padding: 16, alignItems: 'center', gap: 12 },
  titulo: { ...type.headline, color: colors.label },
  cerrar: { paddingVertical: 8, paddingHorizontal: 24 },
  cerrarTexto: { ...type.body, color: colors.blue, fontWeight: '600' },
});
