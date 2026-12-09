import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Share, Platform, Pressable, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import * as Clipboard from 'expo-clipboard';
import { Hoja } from './Hoja';
import { Segmented, IconName } from './IOS';
import { colors, type } from '../theme/ios';
import { grupoService } from '../services/grupoService';
import { mensajeDeError } from '../utils/alerta';
import { Duracion, duraciones, enlaceDeInvitacion, horasDe, nombreDuracion, venceEl } from '../utils/invitacion';

// NUEVO (mig4): invitar con un enlace o un QR que vence cuando la persona quiera (máximo 7 días).
// Al cambiar la duración se crea un enlace nuevo; el anterior sigue sirviendo hasta que venza.
// CAMBIO (mig4): en lugar de dos botones, una fila de apps para mandarlo (WhatsApp, Mensajes, Correo,
// Copiar y Más, que abre el menú del teléfono con todas las apps instaladas). También sale al crear un grupo.

type Props = { visible: boolean; grupoId: number; nombreGrupo: string; codigo: string; onCerrar: () => void; titulo?: string };

export const HojaInvitar: React.FC<Props> = ({ visible, grupoId, nombreGrupo, codigo, onCerrar, titulo = 'Invitar al grupo' }) => {
  const [duracion, setDuracion] = useState<Duracion>('1d');
  const [enlace, setEnlace] = useState<string | null>(null);
  const [vence, setVence] = useState('');
  const [error, setError] = useState('');
  const [copiado, setCopiado] = useState(false);

  const crear = async (d: Duracion) => {
    try {
      setEnlace(null);
      setError('');
      const inv = await grupoService.crearInvitacion(grupoId, horasDe[d]);
      setEnlace(enlaceDeInvitacion(inv.token));
      setVence(venceEl(inv.fechaExpira));
    } catch (e) {
      setError(mensajeDeError(e, 'No se pudo crear el enlace.'));
    }
  };

  useEffect(() => {
    if (visible) crear(duracion);
  }, [visible]);

  const cambiarDuracion = (d: Duracion) => {
    setDuracion(d);
    crear(d);
  };

  const mensaje = `Únete a "${nombreGrupo}" en SplitPay: ${enlace ?? ''}`;
  const texto = encodeURIComponent(mensaje);
  const nav: any = globalThis.navigator;
  const web = Platform.OS === 'web';

  // Abre la app con el mensaje ya escrito; si no se puede, usa el menú del teléfono
  const abrirApp = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      mas();
    }
  };

  const mas = async () => {
    try {
      if (!web) await Share.share({ message: mensaje });
      else if (nav?.share) await nav.share({ text: mensaje });
      else await copiar();
    } catch {
      // se canceló
    }
  };

  const copiar = async () => {
    if (!enlace) return;
    await Clipboard.setStringAsync(enlace);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  return (
    <Hoja visible={visible} titulo={titulo} onCerrar={onCerrar}>
      <View style={styles.qr} accessible accessibilityLabel={enlace ? `Código QR para unirse a ${nombreGrupo}` : 'Creando el enlace'}>
        {enlace ? <QRCode value={enlace} size={200} color={colors.label} backgroundColor={colors.card} /> : error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={colors.blue} />}
      </View>
      {enlace ? (
        <Text style={styles.vence}>
          Vence {vence}
        </Text>
      ) : null}

      <Segmented options={duraciones} value={duracion} onChange={cambiarDuracion} labels={nombreDuracion} />

      <View style={styles.apps}>
        <App icono="logo-whatsapp" nombre="WhatsApp" activo={!!enlace} onPress={() => abrirApp(`https://wa.me/?text=${texto}`)} />
        {!web ? <App icono="chatbubble" nombre="Mensajes" activo={!!enlace} onPress={() => abrirApp(Platform.OS === 'ios' ? `sms:&body=${texto}` : `sms:?body=${texto}`)} /> : null}
        <App icono="mail" nombre="Correo" activo={!!enlace} onPress={() => abrirApp(`mailto:?subject=${encodeURIComponent('Únete a ' + nombreGrupo)}&body=${texto}`)} />
        <App icono={copiado ? 'checkmark' : 'copy'} nombre={copiado ? 'Copiado' : 'Copiar'} activo={!!enlace} onPress={copiar} />
        {!web || nav?.share ? <App icono="ellipsis-horizontal" nombre="Más" activo={!!enlace} onPress={mas} /> : null}
      </View>

      <Text style={styles.codigo} selectable accessibilityLabel={`O usa el código ${codigo.split('').join(' ')}`}>
        O usa el código <Text style={styles.codigoValor}>{codigo}</Text>
      </Text>
    </Hoja>
  );
};

// Un botón redondo con el ícono de la app y su nombre abajo (como el menú de compartir de iOS)
const App = ({ icono, nombre, activo, onPress }: { icono: IconName; nombre: string; activo: boolean; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    disabled={!activo}
    accessibilityRole="button"
    accessibilityLabel={`Enviar por ${nombre}`}
    style={({ pressed }) => [styles.app, { opacity: !activo ? 0.35 : pressed ? 0.6 : 1 }]}
  >
    <View style={styles.appCirculo}>
      <Ionicons name={icono} size={26} color={colors.blue} />
    </View>
    <Text style={styles.appNombre} numberOfLines={1}>{nombre}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  qr: { alignSelf: 'center', width: 224, height: 224, padding: 12, borderRadius: 18, backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator, alignItems: 'center', justifyContent: 'center' },
  vence: { ...type.footnote, color: colors.secondaryLabel, textAlign: 'center', marginTop: -4 },
  error: { ...type.footnote, color: colors.red, textAlign: 'center' },
  apps: { flexDirection: 'row', justifyContent: 'space-around' },
  app: { alignItems: 'center', gap: 6, width: 64 },
  appCirculo: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.blue + '14', alignItems: 'center', justifyContent: 'center' },
  appNombre: { ...type.caption, color: colors.label },
  codigo: { ...type.footnote, color: colors.secondaryLabel, textAlign: 'center' },
  codigoValor: { fontWeight: '700', color: colors.label, letterSpacing: 2 },
});
