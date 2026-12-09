import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Animated, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { MiGrupo } from '../types/grupos';
import { Brillo, Pressy, vibrar, Button } from './IOS';
import { Hoja, CampoHoja } from './Hoja';
import { HojaInvitar } from './HojaInvitar';
import { tokenDeEnlace } from '../utils/invitacion';
import { colors, colorDeModo, raisedShadow, type } from '../theme/ios';
import { nombreRol, plural } from '../utils/textos';
import { avisar, mensajeDeError } from '../utils/alerta';

// NUEVO (mig3): que siempre se note si estás en "Mis gastos" (solo tú) o en un grupo, y cambiar en un toque.
// Una bolita del color del modo (índigo con una persona = personal, azul con varias = grupo), en el lugar
// donde estaba la foto, abre una hoja con Mis gastos y tus grupos.
// CAMBIO (mig4): aquí viven Nuevo grupo y Unirme a un grupo (ya no en la información del grupo).
// Al crear un grupo sale la hoja para mandar el enlace a tus amigos.

type HojaGrupo = 'crear' | 'unirse' | 'compartir' | null;

export const SelectorModo = React.forwardRef<React.ComponentRef<typeof View>, {}>((_props, ref) => {
  const { grupoActivo, esPersonal, cambiarGrupo } = useAuth();
  const insets = useSafeAreaInsets();
  const [abierta, setAbierta] = useState(false);
  const [grupos, setGrupos] = useState<MiGrupo[] | null>(null);
  const [cambiando, setCambiando] = useState<number | null>(null);
  const subir = useRef(new Animated.Value(400)).current;
  const [hoja, setHoja] = useState<HojaGrupo>(null);
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [nuevo, setNuevo] = useState<MiGrupo | null>(null); // grupo recién creado, para compartir su enlace

  // Una hoja se abre cuando la otra ya se cerró (en iOS dos ventanas a la vez no se muestran bien)
  const abrirHoja = (h: HojaGrupo) => {
    setAbierta(false);
    setHoja(null);
    setTexto('');
    setTimeout(() => setHoja(h), 350);
  };

  const crear = async () => {
    if (!texto.trim()) return;
    try {
      setGuardando(true);
      const g = await grupoService.crearGrupo(texto.trim());
      await cambiarGrupo(g);
      vibrar('exito');
      setNuevo(g);
      abrirHoja('compartir');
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

  const cerrar = () => setAbierta(false);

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
  const color = colorDeModo(esPersonal);

  const Opcion = ({ activo, icono, tinte, titulo, subtitulo, onPress, cargando }: {
    activo: boolean; icono: 'person' | 'people'; tinte: string; titulo: string; subtitulo: string; onPress: () => void; cargando: boolean;
  }) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: activo, busy: !!cargando }}
      style={({ pressed }) => [styles.opcion, activo && { backgroundColor: tinte + '14' }, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.opcionIcono, { backgroundColor: tinte }]}>
        <Ionicons name={icono} size={20} color="#FFFFFF" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.opcionTitulo} numberOfLines={1}>{titulo}</Text>
        <Text style={styles.opcionSub} numberOfLines={1}>{subtitulo}</Text>
      </View>
      {cargando ? <ActivityIndicator color={tinte} /> : activo ? <Ionicons name="checkmark-circle" size={24} color={tinte} /> : null}
    </Pressable>
  );

  return (
    <>
      <View ref={ref} collapsable={false}>
        {/* CAMBIO (mig4): el encabezado ya dice dónde estás; este botón solo cambia de grupo */}
        <Pressy onPress={() => setAbierta(true)} accessibilityLabel="Cambiar de grupo" hitSlop={6}>
          <View style={styles.bolita}>
            <Ionicons name="swap-horizontal" size={22} color={colors.blue} />
          </View>
        </Pressy>
      </View>

      <Modal visible={abierta} transparent animationType="fade" onRequestClose={cerrar}>
        <Pressable style={styles.fondo} onPress={cerrar} accessibilityLabel="Cerrar" />
        <Animated.View style={[styles.hoja, raisedShadow, { paddingBottom: insets.bottom + 16, transform: [{ translateY: subir }] }]}>
          <View style={styles.asa} />
          <Text style={styles.hojaTitulo}>Tus grupos</Text>

          {grupos === null ? (
            <ActivityIndicator style={{ marginVertical: 24 }} color={colors.blue} />
          ) : (
            <View style={{ gap: 6, marginTop: 14 }}>
              <Opcion
                activo={esPersonal}
                icono="person"
                tinte={colorDeModo(true)}
                titulo="Mis gastos"
                subtitulo="Solo tú"
                onPress={() => (personal ? elegir(personal) : elegir('personal'))}
                cargando={cambiando === (personal?.grupoId ?? -1)}
              />
              {compartidos.map((g) => (
                <Opcion
                  key={g.grupoId}
                  activo={g.grupoId === grupoActivo?.grupoId}
                  icono="people"
                  tinte={colorDeModo(false)}
                  titulo={g.nombreGrupo}
                  subtitulo={`${nombreRol(g.rol)} · ${plural(g.totalMiembros, 'miembro')}`}
                  onPress={() => elegir(g)}
                  cargando={cambiando === g.grupoId}
                />
              ))}
              <View style={styles.separador} />
              <Pressable onPress={() => abrirHoja('crear')} accessibilityRole="button" style={({ pressed }) => [styles.agregar, pressed && { opacity: 0.6 }]}>
                <Ionicons name="add-circle" size={22} color={colors.blue} />
                <Text style={styles.agregarTexto}>Nuevo grupo</Text>
              </Pressable>
              <Pressable onPress={() => abrirHoja('unirse')} accessibilityRole="button" style={({ pressed }) => [styles.agregar, pressed && { opacity: 0.6 }]}>
                <Ionicons name="qr-code-outline" size={22} color={colors.blue} />
                <Text style={styles.agregarTexto}>Unirme a un grupo</Text>
              </Pressable>
            </View>
          )}
        </Animated.View>
      </Modal>

      <Hoja visible={hoja === 'crear'} titulo="Nuevo grupo" onCerrar={() => setHoja(null)}>
        <CampoHoja etiqueta="Nombre del grupo" value={texto} onChangeText={setTexto} maxLength={100} autoFocus onSubmitEditing={crear} returnKeyType="done" />
        <Button title="Crear" onPress={crear} loading={guardando} disabled={!texto.trim()} />
      </Hoja>

      <Hoja visible={hoja === 'unirse'} titulo="Unirme a un grupo" onCerrar={() => setHoja(null)}>
        <CampoHoja etiqueta="Código o enlace" value={texto} onChangeText={setTexto} autoCapitalize="none" autoCorrect={false} autoFocus onSubmitEditing={unirse} returnKeyType="go" />
        <Button title="Unirme" onPress={unirse} loading={guardando} disabled={!texto.trim()} />
      </Hoja>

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
});
SelectorModo.displayName = 'SelectorModo';

const styles = StyleSheet.create({
  bolita: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blue + '14' },
  fondo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)' },
  hoja: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 8, maxWidth: 560, alignSelf: 'center', width: '100%' },
  asa: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.fill, marginBottom: 14 },
  hojaTitulo: { ...type.title3, color: colors.label, paddingHorizontal: 4 },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginHorizontal: 12, marginVertical: 4 },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14 },
  opcionIcono: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  opcionTitulo: { ...type.body, color: colors.label, fontWeight: '600' },
  opcionSub: { ...type.footnote, color: colors.secondaryLabel, marginTop: 1 },
  agregar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 20 },
  agregarTexto: { ...type.body, color: colors.blue },
});
