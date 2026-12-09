import React, { useEffect, useState } from 'react';
import { Text, StyleSheet, ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { storage } from '../utils/storage';
import { useAuth } from '../context/AuthContext';
import { Section, Row, Avatar, FadeIn, Button, vibrar } from '../components/IOS';
import { Hoja, CampoHoja } from '../components/Hoja';
import { gastoService } from '../services/gastoService';
import { colors, type } from '../theme/ios';
import { avisar, confirmar, mensajeDeError } from '../utils/alerta';
import { SelectorModo } from '../components/SelectorModo';

// NUEVO (mig2): perfil propio. Se abre al tocar tu foto en Inicio.
// Muestra quién eres, un resumen de todos tus grupos y aquí vive "Cerrar sesión".
export default function ProfileScreen() {
  const { user, grupoActivo, signOut, esPersonal } = useAuth();
  const [verGrupos, setVerGrupos] = useState(false);
  const navigation = useNavigation<any>();
  // CAMBIO: sin «Actividad reciente»; esos gastos ya están en Inicio y en Gastos

  // NUEVO (mig4): datos para que te paguen. Solo los ve quien te debe.
  const [datosPago, setDatosPago] = useState('');
  const [editandoPago, setEditandoPago] = useState(false);
  const [borrador, setBorrador] = useState('');
  const [guardandoPago, setGuardandoPago] = useState(false);
  useEffect(() => {
    gastoService.datosPago().then(setDatosPago).catch(() => {});
  }, []);
  const guardarPago = async () => {
    try {
      setGuardandoPago(true);
      setDatosPago(await gastoService.guardarDatosPago(borrador));
      vibrar('exito');
      setEditandoPago(false);
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setGuardandoPago(false);
    }
  };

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

      {/* CAMBIO: en Mis gastos nadie te debe, así que no se muestra */}
      {!esPersonal ? (
      <Section index={3} footer="Solo lo ven las personas que te deben, para que sepan a dónde mandarte el dinero.">
        <Row
          icon="card"
          tint="blue"
          title="Mis datos para que me paguen"
          subtitle={datosPago || 'Banco y CLABE, o número de tarjeta'}
          onPress={() => {
            setBorrador(datosPago);
            setEditandoPago(true);
          }}
        />
      </Section>
      ) : null}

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
      <Hoja visible={editandoPago} titulo="Para que te paguen" onCerrar={() => setEditandoPago(false)}>
        <Text style={styles.ayudaPago}>Escribe tu banco y CLABE, o tu número de tarjeta. Nunca pongas contraseñas ni el código de atrás.</Text>
        <CampoHoja etiqueta="Ej. BBVA · CLABE 012 180 0000000000 0" value={borrador} onChangeText={setBorrador} maxLength={200} multiline autoFocus />
        <Button title="Guardar" onPress={guardarPago} loading={guardandoPago} />
      </Hoja>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  cabecera: { alignItems: 'center', paddingTop: 12, paddingHorizontal: 20, marginBottom: 20 },
  nombre: { ...type.title2, color: colors.label, marginTop: 14, textAlign: 'center' },
  correo: { ...type.subhead, color: colors.secondaryLabel, marginTop: 2 },
  ayudaPago: { ...type.subhead, color: colors.secondaryLabel, lineHeight: 20 },
});
