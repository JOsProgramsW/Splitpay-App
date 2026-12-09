import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image, Modal, ActivityIndicator, Pressable, useWindowDimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Button, Pressy } from './IOS';
import { colors, type } from '../theme/ios';
import { cuotaService } from '../services/cuotaService';
import { gastoService } from '../services/gastoService';
import { avisar, elegirOpcion, mensajeDeError } from '../utils/alerta';

// NUEVO (mig2): comprobante de pago opcional.
// Método simple: se elige una foto (captura de la transferencia, foto del ticket), se reduce a 1000 px de ancho
// en JPEG y se manda como texto ("data:image/jpeg;base64,...") junto con el aviso de pago. Pesa unos 100–200 KB.

const ANCHO_MAX = 1000;

// Abre la galería y regresa la foto ya reducida, o null si se canceló
export async function elegirComprobante(): Promise<string | null> {
  return reducir(await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 1 }));
}

// NUEVO (mig4): en el teléfono se puede tomar la foto con la cámara
async function tomarFoto(): Promise<string | null> {
  const permiso = await ImagePicker.requestCameraPermissionsAsync();
  if (!permiso.granted) {
    avisar('Sin permiso de cámara', 'Actívalo en Ajustes, o elige la foto de tu galería.');
    return null;
  }
  return reducir(await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 1 }));
}

async function reducir(r: ImagePicker.ImagePickerResult): Promise<string | null> {
  if (r.canceled || !r.assets?.length) return null;
  const foto = r.assets[0];
  const ctx = ImageManipulator.manipulate(foto.uri);
  if (foto.width > ANCHO_MAX) ctx.resize({ width: ANCHO_MAX });
  const imagen = await ctx.renderAsync();
  const guardada = await imagen.saveAsync({ format: SaveFormat.JPEG, compress: 0.6, base64: true });
  return guardada.base64 ? `data:image/jpeg;base64,${guardada.base64}` : null;
}

// Botón "Adjuntar comprobante" y, si ya hay uno, la miniatura con "Quitar"
// CAMBIO (mig4): los textos se pueden cambiar para usarlo también con la foto del ticket
type Textos = { boton: string; listo: string; sub: string };
const textosComprobante: Textos = { boton: 'Adjuntar comprobante (opcional)', listo: 'Comprobante listo', sub: 'Se enviará con tu aviso de pago' };
export const textosTicket: Textos = { boton: 'Agregar foto del ticket (opcional)', listo: 'Foto del ticket lista', sub: 'Se guarda con el gasto' };

export function AdjuntarComprobante({ valor, onCambiar, textos = textosComprobante }: { valor: string | null; onCambiar: (v: string | null) => void; textos?: Textos }) {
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
    return <Button title={textos.boton} variant="gray" size="medium" icon="image-outline" onPress={elegir} loading={cargando} />;

  return (
    <View style={styles.adjunto}>
      <Image source={{ uri: valor }} style={styles.miniatura} />
      <View style={{ flex: 1 }}>
        <Text style={styles.adjuntoTitulo}>{textos.listo}</Text>
        <Text style={styles.adjuntoSub}>{textos.sub}</Text>
      </View>
      <Button title="Quitar" variant="plain" size="small" color={colors.red} onPress={() => onCambiar(null)} />
    </View>
  );
}

// NUEVO (mig4): la foto del ticket como un recuadro. Sin foto: una cámara para agregarla.
// Con foto: la miniatura (tocarla la abre en grande) y una X en la esquina para quitarla.
export function FotoTicket({
  valor,
  onCambiar,
  editable = true,
  ocupado = false,
  antes,
  despues,
}: {
  valor: string | null;
  onCambiar: (v: string | null) => void;
  editable?: boolean;
  ocupado?: boolean;
  // CAMBIO: si el recuadro está dentro de una hoja, la hoja se esconde mientras se elige la foto.
  // En el teléfono no se pueden mostrar dos ventanas encima (la hoja y la pregunta o la cámara): la app se trababa.
  antes?: () => Promise<void>;
  despues?: () => void;
}) {
  const [verla, setVerla] = useState(false);
  const [cargando, setCargando] = useState(false);

  const agregar = async () => {
    try {
      await antes?.();
      const opcion = Platform.OS === 'web' ? 1 : await elegirOpcion('Foto del ticket', '', [{ text: 'Tomar foto' }, { text: 'Elegir de la galería' }]);
      if (opcion < 0) return;
      setCargando(true);
      const foto = opcion === 0 ? await tomarFoto() : await elegirComprobante();
      if (foto) onCambiar(foto);
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'No se pudo abrir la foto.'));
    } finally {
      setCargando(false);
      despues?.();
    }
  };

  if (!valor) {
    if (!editable) return null;
    return (
      <Pressy onPress={agregar} disabled={cargando || ocupado} style={styles.agregar} accessibilityLabel="Agregar foto del ticket">
        {cargando || ocupado ? <ActivityIndicator color={colors.blue} /> : <Ionicons name="camera-outline" size={28} color={colors.blue} />}
        <Text style={styles.agregarTexto}>Foto del ticket</Text>
      </Pressy>
    );
  }

  return (
    <View style={styles.marco}>
      <Pressy onPress={() => setVerla(true)} accessibilityLabel="Ver foto del ticket">
        <Image source={{ uri: valor }} style={styles.foto} />
      </Pressy>
      {editable ? (
        <Pressable
          onPress={() => onCambiar(null)}
          disabled={ocupado}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Quitar foto del ticket"
          style={({ pressed }) => [styles.quitar, pressed && { opacity: 0.6 }]}
        >
          <Ionicons name="close" size={15} color="#FFFFFF" />
        </Pressable>
      ) : null}
      <VentanaFoto visible={verla} titulo="Foto del ticket" foto={valor} onCerrar={() => setVerla(false)} />
    </View>
  );
}

// Ventana que descarga y muestra la foto del comprobante de una cuota
export function VerComprobante({ cuotaId, onCerrar }: { cuotaId: number | null; onCerrar: () => void }) {
  return <VerFoto id={cuotaId} titulo="Comprobante de pago" cargar={cuotaService.comprobante} onCerrar={onCerrar} />;
}

// NUEVO (mig4): la foto del ticket de un gasto
export function VerTicket({ gastoId, onCerrar }: { gastoId: number | null; onCerrar: () => void }) {
  return <VerFoto id={gastoId} titulo="Foto del ticket" cargar={gastoService.ticket} onCerrar={onCerrar} />;
}

// CAMBIO (mig4): la ventana sirve para cualquier foto que se pide aparte
function VerFoto({ id, titulo, cargar, onCerrar }: { id: number | null; titulo: string; cargar: (id: number) => Promise<string>; onCerrar: () => void }) {
  const [foto, setFoto] = useState<string | null>(null);

  useEffect(() => {
    if (id == null) return setFoto(null);
    cargar(id)
      .then(setFoto)
      .catch((error) => {
        avisar('No se pudo', mensajeDeError(error, 'No se pudo cargar la foto.'));
        onCerrar();
      });
  }, [id]);

  return <VentanaFoto visible={id != null} titulo={titulo} foto={foto} onCerrar={onCerrar} />;
}

// La foto en grande
export function VentanaFoto({ visible, titulo, foto, onCerrar }: { visible: boolean; titulo: string; foto: string | null; onCerrar: () => void }) {
  const { width, height } = useWindowDimensions();
  const ancho = Math.min(width - 32, 520);
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCerrar}>
      <Pressable style={styles.fondo} onPress={onCerrar} accessible={false}>
        <View style={[styles.tarjeta, { width: ancho }]}>
          <Text style={styles.titulo}>{titulo}</Text>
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
  agregar: {
    width: 96,
    height: 96,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.blue + '66',
    backgroundColor: colors.blue + '0D',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  agregarTexto: { ...type.caption, color: colors.blue, fontWeight: '600' },
  marco: { width: 96, height: 96 },
  foto: { width: 96, height: 96, borderRadius: 14, backgroundColor: colors.fill },
  quitar: {
    position: 'absolute',
    top: -7,
    right: -7,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(60,60,67,0.85)',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
