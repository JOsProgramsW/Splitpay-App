import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Animated, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { MiGrupo } from '../types/grupos';
import { Pressy, vibrar } from './IOS';
import { colors, colorDeModo, raisedShadow, type } from '../theme/ios';
import { nombreRol, plural } from '../utils/textos';
import { avisar, mensajeDeError } from '../utils/alerta';

// NUEVO (mig3): que siempre se note si estás en "Mis gastos" (solo tú) o en un grupo, y cambiar en un toque.
// Una píldora del color del modo (índigo = personal, azul = grupo) abre una hoja con Mis gastos y tus grupos.

export const SelectorModo = React.forwardRef<React.ComponentRef<typeof View>, { onAgregarGrupo: () => void }>(({ onAgregarGrupo }, ref) => {
  const { grupoActivo, esPersonal, cambiarGrupo } = useAuth();
  const insets = useSafeAreaInsets();
  const [abierta, setAbierta] = useState(false);
  const [grupos, setGrupos] = useState<MiGrupo[] | null>(null);
  const [cambiando, setCambiando] = useState<number | null>(null);
  const subir = useRef(new Animated.Value(400)).current;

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
    <Pressable onPress={onPress} style={({ pressed }) => [styles.opcion, activo && { backgroundColor: tinte + '14' }, pressed && { opacity: 0.6 }]}>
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
      <View ref={ref} collapsable={false} style={{ alignSelf: 'flex-start' }}>
        <Pressy onPress={() => setAbierta(true)} accessibilityLabel={`Estás en ${esPersonal ? 'Mis gastos' : grupoActivo?.nombreGrupo}. Toca para cambiar.`}>
          <View style={[styles.chip, { backgroundColor: color }]}>
            <Ionicons name={esPersonal ? 'person' : 'people'} size={15} color="#FFFFFF" />
            <Text style={styles.chipTexto} numberOfLines={1}>
              {esPersonal ? 'Mis gastos' : grupoActivo?.nombreGrupo}
            </Text>
            <Ionicons name="chevron-down" size={14} color="rgba(255,255,255,0.85)" />
          </View>
        </Pressy>
      </View>

      <Modal visible={abierta} transparent animationType="fade" onRequestClose={cerrar}>
        <Pressable style={styles.fondo} onPress={cerrar} accessibilityLabel="Cerrar" />
        <Animated.View style={[styles.hoja, raisedShadow, { paddingBottom: insets.bottom + 16, transform: [{ translateY: subir }] }]}>
          <View style={styles.asa} />
          <Text style={styles.hojaTitulo}>¿Dónde quieres estar?</Text>
          <Text style={styles.hojaSub}>Tus gastos personales y los de cada grupo van por separado.</Text>

          {grupos === null ? (
            <ActivityIndicator style={{ marginVertical: 24 }} color={colors.blue} />
          ) : (
            <View style={{ gap: 6, marginTop: 14 }}>
              <Opcion
                activo={esPersonal}
                icono="person"
                tinte={colorDeModo(true)}
                titulo="Mis gastos"
                subtitulo={personal ? 'Solo tú · tus gastos personales' : 'Solo tú · para llevar tus propias cuentas'}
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
              <Pressable
                onPress={() => {
                  cerrar();
                  onAgregarGrupo();
                }}
                style={({ pressed }) => [styles.agregar, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name="add-circle" size={22} color={colors.blue} />
                <Text style={styles.agregarTexto}>Crear un grupo o unirme con un código</Text>
              </Pressable>
            </View>
          )}
        </Animated.View>
      </Modal>
    </>
  );
});
SelectorModo.displayName = 'SelectorModo';

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, maxWidth: 260 },
  chipTexto: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', letterSpacing: -0.2, flexShrink: 1 },
  fondo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)' },
  hoja: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 8, maxWidth: 560, alignSelf: 'center', width: '100%' },
  asa: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.fill, marginBottom: 14 },
  hojaTitulo: { ...type.title3, color: colors.label, paddingHorizontal: 4 },
  hojaSub: { ...type.subhead, color: colors.secondaryLabel, marginTop: 4, paddingHorizontal: 4 },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14 },
  opcionIcono: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  opcionTitulo: { ...type.body, color: colors.label, fontWeight: '600' },
  opcionSub: { ...type.footnote, color: colors.secondaryLabel, marginTop: 1 },
  agregar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 14, marginTop: 4 },
  agregarTexto: { ...type.body, color: colors.blue },
});
