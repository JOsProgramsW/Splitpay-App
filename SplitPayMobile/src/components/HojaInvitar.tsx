import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Share, Platform } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as Clipboard from 'expo-clipboard';
import { Hoja } from './Hoja';
import { Button, Segmented } from './IOS';
import { colors, type } from '../theme/ios';
import { grupoService } from '../services/grupoService';
import { mensajeDeError } from '../utils/alerta';
import { Duracion, duraciones, enlaceDeInvitacion, horasDe, nombreDuracion, venceEl } from '../utils/invitacion';

// NUEVO (mig4): invitar con un enlace o un QR que vence cuando la persona quiera (máximo 7 días).
// Al cambiar la duración se crea un enlace nuevo; el anterior sigue sirviendo hasta que venza.

type Props = { visible: boolean; grupoId: number; nombreGrupo: string; codigo: string; onCerrar: () => void };

export const HojaInvitar: React.FC<Props> = ({ visible, grupoId, nombreGrupo, codigo, onCerrar }) => {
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

  const compartir = async () => {
    if (!enlace) return;
    const mensaje = `Únete a "${nombreGrupo}" en SplitPay: ${enlace}`;
    try {
      const nav: any = globalThis.navigator;
      if (Platform.OS !== 'web') await Share.share({ message: mensaje });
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
    <Hoja visible={visible} titulo="Invitar al grupo" onCerrar={onCerrar}>
      <View style={styles.qr} accessible accessibilityLabel={enlace ? `Código QR para unirse a ${nombreGrupo}` : 'Creando el enlace'}>
        {enlace ? <QRCode value={enlace} size={200} color={colors.label} backgroundColor={colors.card} /> : error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={colors.blue} />}
      </View>
      {enlace ? (
        <Text style={styles.vence}>
          Vence {vence}
        </Text>
      ) : null}

      <Segmented options={duraciones} value={duracion} onChange={cambiarDuracion} labels={nombreDuracion} />

      <View style={styles.botones}>
        <View style={{ flex: 1 }}>
          <Button title="Compartir" icon="share-outline" onPress={compartir} disabled={!enlace} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title={copiado ? 'Copiado' : 'Copiar'} icon={copiado ? 'checkmark' : 'copy-outline'} variant="tinted" onPress={copiar} disabled={!enlace} />
        </View>
      </View>

      <Text style={styles.codigo} selectable accessibilityLabel={`O usa el código ${codigo.split('').join(' ')}`}>
        O usa el código <Text style={styles.codigoValor}>{codigo}</Text>
      </Text>
    </Hoja>
  );
};

const styles = StyleSheet.create({
  qr: { alignSelf: 'center', width: 224, height: 224, padding: 12, borderRadius: 18, backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator, alignItems: 'center', justifyContent: 'center' },
  vence: { ...type.footnote, color: colors.secondaryLabel, textAlign: 'center', marginTop: -4 },
  error: { ...type.footnote, color: colors.red, textAlign: 'center' },
  botones: { flexDirection: 'row', gap: 10 },
  codigo: { ...type.footnote, color: colors.secondaryLabel, textAlign: 'center' },
  codigoValor: { fontWeight: '700', color: colors.label, letterSpacing: 2 },
});
