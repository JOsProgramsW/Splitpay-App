import React, { useState, useCallback } from 'react';
import { Text, StyleSheet, ScrollView } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { storage } from '../utils/storage';
import { useAuth } from '../context/AuthContext';
import { gastoService } from '../services/gastoService';
import { GastoResponse } from '../types/gastos';
import { Section, Row, Avatar, FadeIn, IconTile } from '../components/IOS';
import { colors, type, formatMoney } from '../theme/ios';
import { confirmar } from '../utils/alerta';
import { iconoDeGasto } from '../utils/iconos';
import { SelectorModo } from '../components/SelectorModo';

// NUEVO (mig2): perfil propio. Se abre al tocar tu foto en Inicio.
// Muestra quién eres, un resumen de todos tus grupos y aquí vive "Cerrar sesión".
export default function ProfileScreen() {
  const { user, grupoActivo, signOut } = useAuth();
  const [actividad, setActividad] = useState<{ grupoId: number; nombreGrupo: string; esPersonal: boolean; gasto: GastoResponse }[] | null>(null);
  const [errorCarga, setErrorCarga] = useState(false);
  const [verGrupos, setVerGrupos] = useState(false);
  const navigation = useNavigation<any>();
  const cargarActividad = () => gastoService.miActividad().then((lista) => { setActividad(lista); setErrorCarga(false); }).catch(() => setErrorCarga(true));

  useFocusEffect(
    useCallback(() => {
      cargarActividad();
    }, [])
  );

  const cerrarSesion = async () => {
    if (await confirmar('Cerrar sesión', '¿Seguro que quieres salir?', 'Cerrar sesión', true)) signOut();
  };

  return (
    <ScrollView style={styles.container} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 110 }}>
      <FadeIn style={styles.cabecera}>
        <Avatar nombre={user?.nombreCompleto ?? '?'} size={88} tint="blue" />
        <Text style={styles.nombre}>{user?.nombreCompleto}</Text>
        <Text style={styles.correo}>{user?.email}</Text>
      </FadeIn>

      {grupoActivo ? (
        <Section index={2}>
          <Row icon="people" tint="blue" title="Tus grupos" onPress={() => setVerGrupos(true)} />
        </Section>
      ) : null}

      <Section title="Actividad reciente" index={3}>
        {errorCarga ? (
          <Row icon="cloud-offline" tint="gray" title="No se pudo cargar la actividad" subtitle="Toca para intentar de nuevo" onPress={cargarActividad} />
        ) : actividad === null ? (
          <Row title="Cargando actividad…" chevron={false} />
        ) : actividad.length === 0 ? (
          <Row icon="receipt-outline" tint="blue" title="Aún no hay movimientos" chevron={false} />
        ) : actividad.map(({ grupoId, nombreGrupo, esPersonal, gasto }) => {
          const parte = gasto.cuotas.find((c) => c.usuarioId === user?.usuarioId);
          const monto = esPersonal ? gasto.montoTotal : parte?.montoAsignado;
          const fecha = new Date(gasto.fechaGasto).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
          return <Row key={`${grupoId}-${gasto.gastoId}`} left={<IconTile {...iconoDeGasto(gasto.concepto, gasto.categoria)} size={36} />}
            title={gasto.concepto} subtitle={`${esPersonal ? 'Mis gastos' : nombreGrupo} · ${fecha}${!esPersonal && parte ? ' · Tu parte' : ''}`}
            value={monto != null ? formatMoney(monto) : 'Pagaste la cuenta'} chevron={false} />;
        })}
      </Section>

      <Section title="Ajustes" index={5}>
          {grupoActivo ? <Row icon="notifications-outline" tint="blue" title="Recordatorios de pagos" onPress={() => navigation.navigate('Recurring')} /> : null}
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

      <Section index={5}>
        <Row title="Cerrar sesión" destructive chevron={false} onPress={cerrarSesion} />
      </Section>
      <SelectorModo abierta={verGrupos} onCerrar={() => setVerGrupos(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  cabecera: { alignItems: 'center', paddingTop: 12, paddingHorizontal: 20, marginBottom: 20 },
  nombre: { ...type.title2, color: colors.label, marginTop: 14, textAlign: 'center' },
  correo: { ...type.subhead, color: colors.secondaryLabel, marginTop: 2 },
});
