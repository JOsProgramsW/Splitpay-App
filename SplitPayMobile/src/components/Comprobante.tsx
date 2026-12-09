import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Image, Modal, ActivityIndicator, Pressable, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Button, Pressy, Row } from './IOS';
import { colors, type } from '../theme/ios';
import { cuotaService } from '../services/cuotaService';
import { gastoService } from '../services/gastoService';
import { avisar, mensajeDeError } from '../utils/alerta';

// NUEVO (mig2): comprobante de pago opcional.
// Método simple: se elige una foto (captura de la transferencia, foto del ticket), se reduce a 1000 px de ancho
// en JPEG y se manda como texto ("data:image/jpeg;base64,...") junto con el aviso de pago. Pesa unos 100–200 KB.

const ANCHO_MAX = 1000;

// Abre la galería y regresa la foto ya reducida, o null si se canceló
export async function elegirComprobante(): Promise<string | null> {
  return reducir(await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 1 }));
}

async function reducir(r: ImagePicker.ImagePickerResult): Promise<string | null> {
  if (r.canceled || !r.assets?.length) return null;
  return reducirFoto(r.assets[0].uri, r.assets[0].width);
}

// Deja la foto en JPEG de máximo ANCHO_MAX de ancho, como texto base64
async function reducirFoto(uri: string, ancho: number): Promise<string | null> {
  const ctx = ImageManipulator.manipulate(uri);
  if (ancho > ANCHO_MAX) ctx.resize({ width: ANCHO_MAX });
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

// NUEVO (mig4): la foto del ticket como una fila más del formulario.
// Sin foto: dos botones, cámara (tomarla) y galería (elegirla). Con foto: la miniatura (tocar la fila la
// abre en grande) y un bote de basura para quitarla. Va directo en la pantalla, nunca dentro de una hoja:
// en el teléfono la cámara no se abre encima de otra ventana.
export function FilaTicket({
  valor,
  onCambiar,
  editable = true,
  ocupado = false,
}: {
  valor: string | null;
  onCambiar: (v: string | null) => void;
  editable?: boolean;
  ocupado?: boolean;
}) {
  const [verla, setVerla] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [camara, setCamara] = useState(false); // NUEVO: cámara dentro de la app, como la del QR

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

  const boton = (icono: 'camera-outline' | 'images-outline' | 'trash-outline', etiqueta: string, alTocar: () => void, rojo = false) => (
    <Pressable
      onPress={alTocar}
      disabled={cargando || ocupado}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [styles.boton, rojo && styles.botonRojo, pressed && { opacity: 0.5 }]}
    >
      <Ionicons name={icono} size={19} color={rojo ? colors.red : colors.blue} />
    </Pressable>
  );

  if (!valor && !editable) return null;

  return (
    <>
      <Row
        title="Foto del ticket"
        subtitle={valor ? 'Toca para verla' : 'Opcional'}
        left={
          valor ? (
            // la miniatura abre la foto (la fila no es botón: adentro ya está el de quitar)
            <Pressable onPress={() => setVerla(true)} accessibilityRole="button" accessibilityLabel="Ver foto del ticket" hitSlop={6} style={({ pressed }) => pressed && { opacity: 0.6 }}>
              <Image source={{ uri: valor }} style={styles.miniFila} />
            </Pressable>
          ) : undefined
        }
        chevron={false}
        right={
          cargando || ocupado ? (
            <ActivityIndicator color={colors.blue} />
          ) : valor ? (
            editable ? boton('trash-outline', 'Quitar foto del ticket', () => onCambiar(null), true) : undefined
          ) : (
            <View style={styles.botones}>
              {boton('camera-outline', 'Tomar foto del ticket', () => setCamara(true))}
              {boton('images-outline', 'Elegir foto del ticket', elegir)}
            </View>
          )
        }
      />
      {valor ? <VentanaFoto visible={verla} titulo="Foto del ticket" foto={valor} onCerrar={() => setVerla(false)} /> : null}
      {camara ? <CamaraTicket onCerrar={() => setCamara(false)} onFoto={(f) => { setCamara(false); onCambiar(f); }} /> : null}
    </>
  );
}

// NUEVO (mig4): cámara a pantalla completa dentro de la app (como al escanear el QR).
// Tomas la foto, la ves, y eliges "Repetir" o "Usar foto".
function CamaraTicket({ onCerrar, onFoto }: { onCerrar: () => void; onFoto: (foto: string) => void }) {
  const insets = useSafeAreaInsets();
  const [permiso, pedirPermiso] = useCameraPermissions();
  const camaraRef = useRef<CameraView>(null);
  const [lista, setLista] = useState(false);
  const [tomando, setTomando] = useState(false);
  const [foto, setFoto] = useState<{ uri: string; width: number } | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (permiso && !permiso.granted && permiso.canAskAgain) pedirPermiso();
  }, [permiso?.granted, permiso?.canAskAgain]);

  const disparar = async () => {
    if (!camaraRef.current || tomando) return;
    try {
      setTomando(true);
      const f = await camaraRef.current.takePictureAsync({ quality: 0.8 });
      if (f) setFoto({ uri: f.uri, width: f.width });
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'No se pudo tomar la foto.'));
    } finally {
      setTomando(false);
    }
  };

  const usar = async () => {
    if (!foto) return;
    try {
      setGuardando(true);
      const lista64 = await reducirFoto(foto.uri, foto.width);
      if (lista64) onFoto(lista64);
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'No se pudo usar la foto.'));
    } finally {
      setGuardando(false);
    }
  };

  const sinPermiso = permiso && !permiso.granted;

  return (
    <Modal visible animationType="slide" onRequestClose={onCerrar} statusBarTranslucent>
      <View style={styles.camFondo}>
        {foto ? (
          <Image source={{ uri: foto.uri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
        ) : sinPermiso ? (
          <View style={styles.camAviso}>
            <Ionicons name="camera-outline" size={44} color="#fff" />
            <Text style={styles.camAvisoTitulo}>Permite usar la cámara</Text>
            <Text style={styles.camAvisoTexto}>Así puedes tomar la foto del ticket sin salir de la app.</Text>
            {permiso?.canAskAgain ? <Button title="Permitir" onPress={pedirPermiso} /> : <Text style={styles.camAvisoTexto}>Actívalo en Ajustes.</Text>}
          </View>
        ) : permiso ? (
          <CameraView ref={camaraRef} style={StyleSheet.absoluteFill} facing="back" onCameraReady={() => setLista(true)} />
        ) : null}

        {/* Arriba: cerrar */}
        <Pressable
          onPress={onCerrar}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Cerrar cámara"
          style={({ pressed }) => [styles.camCerrar, { top: insets.top + 12 }, pressed && { opacity: 0.6 }]}
        >
          <Ionicons name="close" size={24} color="#fff" />
        </Pressable>
        {!foto && !sinPermiso ? <Text style={[styles.camGuia, { top: insets.top + 20 }]}>Encuadra el ticket completo</Text> : null}

        {/* Abajo: disparar, o repetir / usar */}
        <View style={[styles.camAbajo, { paddingBottom: insets.bottom + 28 }]}>
          {foto ? (
            <>
              <Pressable onPress={() => setFoto(null)} disabled={guardando} accessibilityRole="button" style={({ pressed }) => [styles.camTexto, pressed && { opacity: 0.6 }]}>
                <Text style={styles.camTextoLetra}>Repetir</Text>
              </Pressable>
              <Pressable onPress={usar} disabled={guardando} accessibilityRole="button" style={({ pressed }) => [styles.camUsar, pressed && { opacity: 0.8 }]}>
                {guardando ? <ActivityIndicator color="#fff" /> : <Text style={styles.camUsarLetra}>Usar foto</Text>}
              </Pressable>
            </>
          ) : !sinPermiso ? (
            <Pressable
              onPress={disparar}
              disabled={!lista || tomando}
              accessibilityRole="button"
              accessibilityLabel="Tomar foto"
              style={({ pressed }) => [styles.camDisparo, (!lista || tomando) && { opacity: 0.5 }, pressed && { transform: [{ scale: 0.92 }] }]}
            >
              <View style={styles.camDisparoCentro} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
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
  botones: { flexDirection: 'row', gap: 10 },
  camFondo: { flex: 1, backgroundColor: '#000' },
  camCerrar: { position: 'absolute', left: 16, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  camGuia: { position: 'absolute', alignSelf: 'center', ...type.subhead, color: '#fff', backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, overflow: 'hidden' },
  camAbajo: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, paddingTop: 20, paddingHorizontal: 24 },
  camDisparo: { width: 74, height: 74, borderRadius: 37, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  camDisparoCentro: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#fff' },
  camTexto: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center' },
  camTextoLetra: { ...type.headline, color: '#fff' },
  camUsar: { flex: 1, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blue },
  camUsarLetra: { ...type.headline, color: '#fff' },
  camAviso: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
  camAvisoTitulo: { ...type.title3, color: '#fff', textAlign: 'center' },
  camAvisoTexto: { ...type.subhead, color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
  boton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blue + '1A' },
  botonRojo: { backgroundColor: colors.red + '1A' },
  miniFila: { width: 40, height: 40, borderRadius: 8, backgroundColor: colors.fill },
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
