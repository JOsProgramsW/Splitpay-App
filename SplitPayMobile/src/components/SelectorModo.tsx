import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Animated, ActivityIndicator, ScrollView, useWindowDimensions, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { MiGrupo } from '../types/grupos';
import { vibrar, Button, IconTile, IconName } from './IOS';
import { Hoja, CampoHoja } from './Hoja';
import { HojaInvitar } from './HojaInvitar';
import { HojaUso } from './HojaUso'; // NUEVO (mig4)
import { iconoGrupo } from '../utils/plantillas'; // NUEVO (mig4)
import { tokenDeEnlace } from '../utils/invitacion';
import { colors, raisedShadow, type } from '../theme/ios';
import { nombreRol, plural } from '../utils/textos';
import { avisar, mensajeDeError } from '../utils/alerta';
import { CameraView, useCameraPermissions } from 'expo-camera';

// NUEVO (mig3): que siempre se note si estás en "Mis gastos" (solo tú) o en un grupo, y cambiar en un toque.
// Una bolita del color del modo (índigo con una persona = personal, azul con varias = grupo), en el lugar
// donde estaba la foto, abre una hoja con Mis gastos y tus grupos.
// CAMBIO (mig4): aquí viven Nuevo grupo y Unirme a un grupo (ya no en la información del grupo).
// Al crear un grupo sale la hoja para mandar el enlace a tus amigos.

type HojaGrupo = 'crear' | 'unirse' | 'uso' | 'compartir' | null;
// NUEVO: Inicio puede abrir directo Unirme o Crear (la tarjeta de «¿Te invitaron?»)
export type PedidoGrupo = { hoja: 'crear' | 'unirse'; n: number } | null;

// CAMBIO (mig4): ya no tiene botón propio; Inicio la abre al tocar el nombre del grupo.
export function SelectorModo({ abierta, onCerrar, pedido }: { abierta: boolean; onCerrar: () => void; pedido?: PedidoGrupo }) {
  const { grupoActivo, esPersonal, cambiarGrupo } = useAuth();
  const insets = useSafeAreaInsets();
  const { height: alto } = useWindowDimensions();
  const [grupos, setGrupos] = useState<MiGrupo[] | null>(null);
  const [cambiando, setCambiando] = useState<number | null>(null);
  const subir = useRef(new Animated.Value(400)).current;
  const [hoja, setHoja] = useState<HojaGrupo>(null);
  const [texto, setTexto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [escanear, setEscanear] = useState(false);
  const [, pedirCamara] = useCameraPermissions();
  const lecturaEnCurso = useRef(false);
  const [guardando, setGuardando] = useState(false);
  const [nuevo, setNuevo] = useState<MiGrupo | null>(null); // grupo recién creado, para compartir su enlace

  // Una hoja se abre cuando la otra ya se cerró (en iOS dos ventanas a la vez no se muestran bien)
  const abrirHoja = (h: HojaGrupo) => {
    onCerrar();
    setHoja(null);
    setTexto('');
    setDescripcion('');
    setEscanear(false);
    setTimeout(() => setHoja(h), 350);
  };

  useEffect(() => {
    if (!pedido) return;
    setTexto('');
    setDescripcion('');
    setEscanear(false);
    setHoja(pedido.hoja);
  }, [pedido?.n]);

  const abrirCamara = async () => {
    const permiso = await pedirCamara();
    if (!permiso.granted) return avisar('Cámara no disponible', 'Permite el acceso a la cámara o pega el enlace de invitación.');
    Keyboard.dismiss();
    lecturaEnCurso.current = false;
    setEscanear(true);
  };

  const crear = async () => {
    if (!texto.trim()) return;
    try {
      setGuardando(true);
      const g = await grupoService.crearGrupo(texto.trim(), descripcion);
      await cambiarGrupo(g);
      vibrar('exito');
      setNuevo(g);
      abrirHoja('uso'); // NUEVO (mig4): primero para qué es, luego invitar
    } catch (error) {
      avisar('No se pudo crear', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  // Acepta el código o un enlace de invitación pegado
  const unirse = async () => {
    if (!texto.trim()) return;
    try {
      setGuardando(true);
      const token = tokenDeEnlace(texto);
      const g = token ? await grupoService.unirseEnlace(token) : await grupoService.unirse(texto.trim());
      await cambiarGrupo(g);
      vibrar('exito');
      setHoja(null);
      // NUEVO: que quede claro que ya entraste
      avisar(`Ya estás en ${g.nombreGrupo}`, 'Aquí ves los gastos del grupo y cuánto te toca a ti.');
    } catch (error) {
      avisar('No se pudo unir', mensajeDeError(error, 'Revisa el código o el enlace.'));
    } finally {
      setGuardando(false);
    }
  };

  useEffect(() => {
    if (!abierta) return;
    subir.setValue(400);
    Animated.spring(subir, { toValue: 0, friction: 9, tension: 80, useNativeDriver: true }).start();
    grupoService.misGrupos().then(setGrupos).catch(() => setGrupos([]));
  }, [abierta]);

  const cerrar = onCerrar;

  const elegir = async (g: MiGrupo | 'personal') => {
    const id = g === 'personal' ? -1 : g.grupoId;
    if (g !== 'personal' && g.grupoId === grupoActivo?.grupoId) return cerrar();
    try {
      setCambiando(id);
      await cambiarGrupo(g === 'personal' ? await grupoService.personal() : g);
      vibrar('exito');
      cerrar();
    } catch (error) {
      avisar('No se pudo cambiar', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setCambiando(null);
    }
  };

  const personal = grupos?.find((g) => g.esPersonal);
  const compartidos = (grupos ?? []).filter((g) => !g.esPersonal);

  const Opcion = ({ activo, icono, tinte, titulo, subtitulo, onPress, cargando }: {
    activo: boolean; icono: 'person' | IconName; tinte: string; titulo: string; subtitulo?: string; onPress: () => void; cargando: boolean;
  }) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: activo, busy: !!cargando }}
      style={({ pressed }) => [styles.opcion, pressed && { opacity: 0.6 }]}
    >
      <IconTile icon={icono === 'person' ? 'wallet' : icono} tint="blue" size={38} />
      <View style={{ flex: 1 }}>
        <Text style={styles.opcionTitulo} numberOfLines={1}>{titulo}</Text>
        {subtitulo ? <Text style={styles.opcionSub} numberOfLines={1}>{subtitulo}</Text> : null}
      </View>
      {cargando ? <ActivityIndicator color={tinte} /> : activo ? <Ionicons name="checkmark-circle" size={24} color={tinte} /> : null}
    </Pressable>
  );

  return (
    <>
      <Modal visible={abierta} transparent animationType="fade" onRequestClose={cerrar}>
        <Pressable style={styles.fondo} onPress={cerrar} accessibilityLabel="Cerrar" />
        <Animated.View style={[styles.hoja, raisedShadow, { paddingBottom: insets.bottom + 16, transform: [{ translateY: subir }] }]}>
          <View style={styles.asa} />
          {/* CAMBIO (mig4): lo personal va aparte de los grupos, y crear o unirse son dos íconos
              junto al título "Grupos" (no ocupan filas) */}
          {grupos === null ? (
            <ActivityIndicator style={{ marginVertical: 24 }} color={colors.blue} />
          ) : (
            <ScrollView style={{ maxHeight: alto * 0.65 }} contentContainerStyle={{ paddingBottom: 4 }}>
              <Text style={styles.seccion}>PERSONAL</Text>
              <View style={styles.tarjeta}>
                <Opcion
                  activo={esPersonal}
                  icono="person"
                  tinte={colors.blue}
                  titulo="Mis gastos"
                  onPress={() => (personal ? elegir(personal) : elegir('personal'))}
                  cargando={cambiando === (personal?.grupoId ?? -1)}
                />
              </View>

              <View style={styles.seccionFila}>
                <Text style={[styles.seccion, { flex: 1, marginBottom: 0 }]}>GRUPOS</Text>
                {/* CAMBIO: con texto, para que se entienda sin adivinar qué hace cada ícono */}
                <Pressable onPress={() => abrirHoja('unirse')} hitSlop={6} accessibilityRole="button" accessibilityLabel="Unirme a un grupo" style={({ pressed }) => [styles.pildora, pressed && { opacity: 0.5 }]}>
                  <Ionicons name="enter-outline" size={17} color={colors.blue} />
                  <Text style={styles.pildoraTexto}>Unirme</Text>
                </Pressable>
                <Pressable onPress={() => abrirHoja('crear')} hitSlop={6} accessibilityRole="button" accessibilityLabel="Crear grupo" style={({ pressed }) => [styles.pildora, pressed && { opacity: 0.5 }]}>
                  <Ionicons name="add" size={19} color={colors.blue} />
                  <Text style={styles.pildoraTexto}>Crear</Text>
                </Pressable>
              </View>
              {compartidos.length > 0 ? (
                <View style={styles.tarjeta}>
                  {compartidos.map((g, i) => (
                    <View key={g.grupoId}>
                      {i > 0 ? <View style={styles.separador} /> : null}
                      <Opcion
                        activo={g.grupoId === grupoActivo?.grupoId}
                        icono={iconoGrupo(g.uso)}
                        tinte={colors.blue}
                        titulo={g.nombreGrupo}
                        subtitulo={`${nombreRol(g.rol)} · ${plural(g.totalMiembros, 'miembro')}`}
                        onPress={() => elegir(g)}
                        cargando={cambiando === g.grupoId}
                      />
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.vacio}>¿Te invitaron? Toca Unirme y escribe el código que te mandaron.</Text>
              )}
            </ScrollView>
          )}
        </Animated.View>
      </Modal>

      <Hoja visible={hoja === 'crear'} titulo="Nuevo grupo" onCerrar={() => setHoja(null)}>
        <CampoHoja etiqueta="Nombre del grupo" value={texto} onChangeText={setTexto} maxLength={100} autoFocus returnKeyType="next" />
        <CampoHoja etiqueta="Descripción (opcional)" value={descripcion} onChangeText={setDescripcion} maxLength={300} multiline />
        <Button title="Crear" onPress={crear} loading={guardando} disabled={!texto.trim()} />
      </Hoja>

      <Hoja visible={hoja === 'unirse'} titulo="Unirme a un grupo" onCerrar={() => { setEscanear(false); setHoja(null); }}>
        {escanear ? (
          <CameraView style={styles.camara} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => {
            if (lecturaEnCurso.current) return;
            lecturaEnCurso.current = true;
            setEscanear(false);
            if (tokenDeEnlace(data)) setTexto(data);
            else avisar('Código no válido', 'Escanea una invitación de SplitPay.');
          }} />
        ) : <Button title="Escanear QR" icon="qr-code-outline" variant="tinted" onPress={abrirCamara} />}
        <CampoHoja etiqueta="Código que te mandaron (ej. AB12CD)" value={texto} onChangeText={setTexto} autoCapitalize="none" autoCorrect={false} autoFocus onSubmitEditing={unirse} returnKeyType="go" />
        <Button title="Unirme" onPress={unirse} loading={guardando} disabled={!texto.trim()} />
      </Hoja>

      {/* NUEVO (mig4): ¿para qué es el grupo? (plantilla), con Omitir */}
      <HojaUso visible={hoja === 'uso'} grupo={nuevo} onListo={() => abrirHoja('compartir')} />

      {nuevo ? (
        <HojaInvitar
          visible={hoja === 'compartir'}
          titulo="Invita a tus amigos"
          grupoId={nuevo.grupoId}
          nombreGrupo={nuevo.nombreGrupo}
          codigo={nuevo.codigoInvitacion}
          onCerrar={() => setHoja(null)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  fondo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)' },
  hoja: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.groupedBackground, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 8, maxWidth: 560, alignSelf: 'center', width: '100%' },
  asa: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.fill, marginBottom: 14 },
  seccion: { ...type.footnote, fontWeight: '600', color: colors.secondaryLabel, paddingHorizontal: 16, marginBottom: 6 },
  seccionFila: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 22, marginBottom: 10, paddingRight: 4 }, // CAMBIO: los botones se separan de la lista y quedan a la altura de «GRUPOS»
  pildora: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: colors.card },
  pildoraTexto: { ...type.subhead, color: colors.blue, fontWeight: '600' },
  tarjeta: { backgroundColor: colors.card, borderRadius: 14, overflow: 'hidden' },
  vacio: { ...type.footnote, color: colors.secondaryLabel, paddingHorizontal: 16 },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginLeft: 62 },
  camara: { height: 220, borderRadius: 14, overflow: 'hidden' },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12 },
  opcionIcono: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  opcionTitulo: { ...type.body, color: colors.label, fontWeight: '600' },
  opcionSub: { ...type.footnote, color: colors.secondaryLabel, marginTop: 1 },
});
