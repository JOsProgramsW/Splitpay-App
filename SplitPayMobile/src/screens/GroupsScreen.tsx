import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { MiGrupo } from '../types/grupos';
import { Section, Row, Field, Button, Avatar, Chip } from '../components/IOS';
import { Ionicons } from '@expo/vector-icons';
import { colors, formatMoney } from '../theme/ios';
import { avisar } from '../utils/alerta';

// Multigrupo: ver todos mis grupos, cambiar el grupo activo, crear uno nuevo o unirme con código.
// CAMBIO (iOS v2): avatar de color por grupo, chips de rol/deuda y marca de selección.
export default function GroupsScreen() {
  const { grupoActivo, cambiarGrupo } = useAuth();
  const navigation = useNavigation<any>();

  const [grupos, setGrupos] = useState<MiGrupo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [nombreNuevo, setNombreNuevo] = useState('');
  const [codigo, setCodigo] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = async () => {
    try {
      setCargando(true);
      setGrupos(await grupoService.misGrupos());
    } catch (error) {
      console.error('Error al cargar grupos:', error);
    } finally {
      setCargando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [])
  );

  const seleccionar = async (g: MiGrupo) => {
    await cambiarGrupo(g);
    navigation.goBack();
  };

  const crear = async () => {
    if (!nombreNuevo.trim()) return avisar('Validación', 'Escribe el nombre del grupo.');
    try {
      setGuardando(true);
      const g = await grupoService.crearGrupo(nombreNuevo.trim());
      setNombreNuevo('');
      await cambiarGrupo(g);
      avisar('Grupo creado', `Comparte el código ${g.codigoInvitacion} para invitar a otros.`);
      cargar();
    } catch (error: any) {
      avisar('Error', error.response?.data?.mensaje || 'No se pudo crear el grupo.');
    } finally {
      setGuardando(false);
    }
  };

  const unirse = async () => {
    if (!codigo.trim()) return avisar('Validación', 'Escribe el código de invitación.');
    try {
      setGuardando(true);
      const g = await grupoService.unirse(codigo.trim());
      setCodigo('');
      await cambiarGrupo(g);
      avisar('¡Listo!', `Ahora eres miembro de ${g.nombreGrupo}.`);
      cargar();
    } catch (error: any) {
      avisar('Error', error.response?.data?.mensaje || 'No se pudo unir al grupo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={cargando && grupos.length > 0} onRefresh={cargar} tintColor={colors.blue} />}
    >
      <Section title="Mis grupos" footer="Toca un grupo para trabajar en él.">
        {grupos.map((g) => {
          const activo = g.grupoId === grupoActivo?.grupoId;
          return (
            <Row
              key={g.grupoId}
              left={
                <View>
                  <Avatar nombre={g.nombreGrupo} size={40} />
                  {activo ? (
                    <View style={styles.check}>
                      <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>
              }
              title={g.nombreGrupo}
              subtitle={`${g.totalMiembros} ${g.totalMiembros === 1 ? 'miembro' : 'miembros'} · Código ${g.codigoInvitacion}`}
              onPress={() => seleccionar(g)}
              chevron={false}
              right={
                <View style={styles.derecha}>
                  <Chip text={g.rol} color={g.rol === 'Admin' ? colors.indigo : colors.gray} />
                  <Text style={[styles.deuda, { color: g.deudaPendiente > 0 ? colors.red : colors.green }]}>
                    {g.deudaPendiente > 0 ? formatMoney(g.deudaPendiente) : 'Al corriente'}
                  </Text>
                </View>
              }
            />
          );
        })}
      </Section>

      <Section title="Crear un grupo nuevo" footer="Serás el administrador del nuevo grupo." index={1}>
        <Field label="Nombre" placeholder="Ej. Viaje a Oaxaca" value={nombreNuevo} onChangeText={setNombreNuevo} />
      </Section>
      <View style={styles.btn}>
        <Button title="Crear grupo" variant="tinted" icon="add" onPress={crear} loading={guardando} />
      </View>

      <Section title="Unirme a un grupo" index={2}>
        <Field label="Código" placeholder="6 caracteres" autoCapitalize="characters" value={codigo} onChangeText={setCodigo} />
      </Section>
      <View style={styles.btn}>
        <Button title="Unirme" variant="gray" icon="enter-outline" onPress={unirse} loading={guardando} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  derecha: { alignItems: 'flex-end', gap: 4 },
  deuda: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  check: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.blue,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btn: { paddingHorizontal: 16, marginTop: -14, marginBottom: 30 },
});
