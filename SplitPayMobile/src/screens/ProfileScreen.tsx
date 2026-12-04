import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { storage } from '../utils/storage';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { MiGrupo } from '../types/grupos';
import { Section, Row, Avatar, FadeIn, Esqueleto } from '../components/IOS';
import { colors, type, formatMoney, softShadow } from '../theme/ios';
import { confirmar } from '../utils/alerta';
import { nombreRol } from '../utils/textos';

// NUEVO (mig2): perfil propio. Se abre al tocar tu foto en Inicio.
// Muestra quién eres, un resumen de todos tus grupos y aquí vive "Cerrar sesión".
export default function ProfileScreen() {
  const { user, grupoActivo, signOut } = useAuth();
  const [grupos, setGrupos] = useState<MiGrupo[] | null>(null);
  const navigation = useNavigation<any>();

  useFocusEffect(
    useCallback(() => {
      grupoService.misGrupos().then(setGrupos).catch(() => setGrupos([]));
    }, [])
  );

  // CAMBIO (mig2): "Mis gastos" (sin grupo) no cuenta como grupo
  const compartidos = (grupos ?? []).filter((g) => !g.esPersonal);
  const deudaTotal = compartidos.reduce((s, g) => s + g.deudaPendiente, 0);
  const alCorriente = compartidos.filter((g) => g.deudaPendiente === 0).length;
  const adminDe = compartidos.filter((g) => g.rol === 'Admin').length;

  const cerrarSesion = async () => {
    if (await confirmar('Cerrar sesión', '¿Seguro que quieres salir?', 'Cerrar sesión', true)) signOut();
  };

  const datos = [
    { valor: formatMoney(deudaTotal), etiqueta: 'Debes en total', color: deudaTotal > 0 ? colors.label : colors.blue },
    { valor: String(compartidos.length), etiqueta: compartidos.length === 1 ? 'Grupo' : 'Grupos', color: colors.label },
    { valor: String(adminDe), etiqueta: 'Administras', color: colors.label },
  ];

  return (
    <ScrollView style={styles.container} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 40 }}>
      <FadeIn style={styles.cabecera}>
        <Avatar nombre={user?.nombreCompleto ?? '?'} size={88} tint="blue" />
        <Text style={styles.nombre}>{user?.nombreCompleto}</Text>
        <Text style={styles.correo}>{user?.email}</Text>
        {grupoActivo ? (
          <Text style={styles.rol}>
            {grupoActivo.esPersonal ? 'Usando Mis gastos' : `${nombreRol(grupoActivo.rol)} en ${grupoActivo.nombreGrupo}`}
          </Text>
        ) : null}
      </FadeIn>

      {/* Resumen de todos tus grupos */}
      <View style={styles.datos}>
        {datos.map((d, i) => (
          <FadeIn key={d.etiqueta} index={i + 1} style={[styles.dato, softShadow]}>
            {grupos ? (
              <Text style={[styles.datoValor, { color: d.color }]} numberOfLines={1} adjustsFontSizeToFit>
                {d.valor}
              </Text>
            ) : (
              <Esqueleto ancho={70} alto={22} />
            )}
            <Text style={styles.datoEtiqueta}>{d.etiqueta}</Text>
          </FadeIn>
        ))}
      </View>

      {compartidos.length > 0 ? (
        <Text style={styles.resumen}>
          {deudaTotal === 0
            ? 'No debes nada en ninguno de tus grupos.'
            : `Estás al corriente en ${alCorriente} de ${compartidos.length} ${compartidos.length === 1 ? 'grupo' : 'grupos'}.`}
        </Text>
      ) : null}

      {/* NUEVO (mig2): vuelve a Inicio y el tutorial empieza otra vez */}
      {grupoActivo ? (
        <Section index={4}>
          {/* NUEVO (mig3): Mis grupos ya no está en la barra; se abre desde aquí */}
          <Row icon="people" tint="indigo" title="Mis grupos" onPress={() => navigation.navigate('Groups')} />
          <Row
            icon="help-buoy"
            tint="blue"
            title="Ver el tutorial otra vez"
            onPress={async () => {
              await storage.remove(`tutorial_visto_${user?.usuarioId}`);
              navigation.navigate('Home');
            }}
          />
        </Section>
      ) : null}

      <Section index={5}>
        <Row title="Cerrar sesión" destructive chevron={false} onPress={cerrarSesion} />
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  cabecera: { alignItems: 'center', paddingTop: 12, paddingHorizontal: 20, marginBottom: 20 },
  nombre: { ...type.title2, color: colors.label, marginTop: 14, textAlign: 'center' },
  correo: { ...type.subhead, color: colors.secondaryLabel, marginTop: 2 },
  rol: { ...type.footnote, color: colors.blue, fontWeight: '600', marginTop: 8 },
  datos: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 8 },
  resumen: { ...type.footnote, color: colors.secondaryLabel, textAlign: 'center', marginHorizontal: 32, marginBottom: 24 },
  dato: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 14,
    paddingHorizontal: 8,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  datoValor: { fontSize: 20, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  datoEtiqueta: { ...type.footnote, color: colors.secondaryLabel },
});
