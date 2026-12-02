import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { MiGrupo } from '../types/grupos';
import { Section, Row, Field, Button } from '../components/IOS';
import { colors, type, formatMoney } from '../theme/ios';

// NUEVO (multigrupo): ver todos mis grupos, cambiar el grupo activo, crear uno nuevo o unirme con código.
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
    if (!nombreNuevo.trim()) return Alert.alert('Validación', 'Escribe el nombre del grupo.');
    try {
      setGuardando(true);
      const g = await grupoService.crearGrupo(nombreNuevo.trim());
      setNombreNuevo('');
      await cambiarGrupo(g);
      Alert.alert('Grupo creado', `Comparte el código ${g.codigoInvitacion} para invitar a otros.`);
      cargar();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.mensaje || 'No se pudo crear el grupo.');
    } finally {
      setGuardando(false);
    }
  };

  const unirse = async () => {
    if (!codigo.trim()) return Alert.alert('Validación', 'Escribe el código de invitación.');
    try {
      setGuardando(true);
      const g = await grupoService.unirse(codigo.trim());
      setCodigo('');
      await cambiarGrupo(g);
      Alert.alert('¡Listo!', `Ahora eres miembro de ${g.nombreGrupo}.`);
      cargar();
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.mensaje || 'No se pudo unir al grupo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} />}
    >
      <Section title="Mis grupos" footer="Toca un grupo para trabajar en él.">
        {grupos.map((g) => (
          <Row
            key={g.grupoId}
            title={g.nombreGrupo}
            subtitle={`${g.rol} · ${g.totalMiembros} miembros · Debes ${formatMoney(g.deudaPendiente)}`}
            onPress={() => seleccionar(g)}
            chevron={false}
            right={g.grupoId === grupoActivo?.grupoId ? <Text style={styles.check}>✓</Text> : null}
          />
        ))}
      </Section>

      <Section title="Crear un grupo nuevo" footer="Serás el administrador del nuevo grupo.">
        <Field label="Nombre" placeholder="Ej. Viaje a Oaxaca" value={nombreNuevo} onChangeText={setNombreNuevo} />
      </Section>
      <View style={styles.btn}>
        <Button title="Crear grupo" variant="tinted" onPress={crear} loading={guardando} />
      </View>

      <Section title="Unirme a un grupo">
        <Field label="Código" placeholder="6 caracteres" autoCapitalize="characters" value={codigo} onChangeText={setCodigo} />
      </Section>
      <View style={styles.btn}>
        <Button title="Unirme" variant="tinted" onPress={unirse} loading={guardando} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  check: { ...type.headline, color: colors.blue },
  btn: { paddingHorizontal: 16, marginTop: -12, marginBottom: 28 },
});
