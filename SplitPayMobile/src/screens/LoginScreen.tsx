import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { Section, Field, Button, Segmented, FadeIn } from '../components/IOS';
import { colors, gradients, type, glowShadow } from '../theme/ios';

// CAMBIO (iOS v2): fondo con degradado, logo con sombra y formulario en una hoja blanca.
// La lógica de login/registro no cambió.
export default function LoginScreen() {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const [modo, setModo] = useState<'Entrar' | 'Registro'>('Entrar');
  const [tipoRegistro, setTipoRegistro] = useState<'CrearGrupo' | 'UnirseGrupo'>('CrearGrupo');
  const [loading, setLoading] = useState(false);

  const [nombreCompleto, setNombreCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nombreGrupo, setNombreGrupo] = useState('');
  const [codigoInvitacion, setCodigoInvitacion] = useState('');

  const isRegister = modo === 'Registro';

  const handleSubmit = async () => {
    if (!email || !password || (isRegister && !nombreCompleto)) {
      Alert.alert('Campos requeridos', 'Por favor completa los datos obligatorios.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = isRegister ? '/Auth/register' : '/Auth/login';
      const payload = isRegister
        ? { nombreCompleto, email, password, tipoRegistro, nombreGrupo, codigoInvitacion }
        : { email, password };

      const response = await apiClient.post(endpoint, payload);
      await signIn(response.data);
    } catch (error: any) {
      const msg = error.response?.data?.mensaje || 'No se pudo conectar con el servidor.';
      Alert.alert('Error de autenticación', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={['#2F8CFF', '#5B5BF0', '#8E3BD9']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
      <StatusBar style="light" />
      <View style={[styles.burbuja, { width: 260, height: 260, top: -80, right: -90 }]} />
      <View style={[styles.burbuja, { width: 160, height: 160, top: 180, left: -70 }]} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 40 }]} keyboardShouldPersistTaps="handled">
          <FadeIn style={styles.marca}>
            <View style={[styles.logoBox, glowShadow('#1B1B6B')]}>
              <Text style={styles.logoIcon}>÷</Text>
            </View>
            <Text style={styles.logo}>SplitPay</Text>
            <Text style={styles.subtitle}>Gastos compartidos, sin complicaciones</Text>
          </FadeIn>

          <FadeIn index={2} style={[styles.hoja, { paddingBottom: insets.bottom + 28 }]}>
            <View style={styles.agarradera} />
            <Text style={styles.hojaTitulo}>{isRegister ? 'Crea tu cuenta' : 'Bienvenido de vuelta'}</Text>

            <View style={styles.segmentedBox}>
              <Segmented
                options={['Entrar', 'Registro'] as const}
                labels={{ Entrar: 'Iniciar sesión', Registro: 'Crear cuenta' }}
                value={modo}
                onChange={setModo}
              />
            </View>

            {isRegister && (
              <Section title="Tu grupo" style={styles.seccion}>
                <View style={{ padding: 8 }}>
                  <Segmented
                    options={['CrearGrupo', 'UnirseGrupo'] as const}
                    labels={{ CrearGrupo: 'Crear grupo', UnirseGrupo: 'Unirme con código' }}
                    value={tipoRegistro}
                    onChange={setTipoRegistro}
                  />
                </View>
                {tipoRegistro === 'CrearGrupo' ? (
                  <Field label="Grupo" placeholder="Ej. Depa 4B" value={nombreGrupo} onChangeText={setNombreGrupo} />
                ) : (
                  <Field
                    label="Código"
                    placeholder="6 caracteres"
                    autoCapitalize="characters"
                    value={codigoInvitacion}
                    onChangeText={setCodigoInvitacion}
                  />
                )}
              </Section>
            )}

            <Section title="Cuenta" style={styles.seccion}>
              {isRegister ? (
                <Field label="Nombre" placeholder="Nombre completo" value={nombreCompleto} onChangeText={setNombreCompleto} />
              ) : null}
              <Field
                label="Correo"
                placeholder="correo@ejemplo.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
              <Field
                label="Contraseña"
                placeholder="Requerida"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                onSubmitEditing={handleSubmit}
              />
            </Section>

            <Button title={isRegister ? 'Crear cuenta' : 'Iniciar sesión'} onPress={handleSubmit} loading={loading} />
          </FadeIn>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'flex-end' },
  burbuja: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.10)' },
  marca: { alignItems: 'center', marginBottom: 32 },
  logoBox: {
    width: 84,
    height: 84,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  logoIcon: { fontSize: 50, color: gradients.primary[1], fontWeight: '800', marginTop: -4 },
  logo: { ...type.largeTitle, fontSize: 38, color: '#FFFFFF' },
  subtitle: { ...type.subhead, color: 'rgba(255,255,255,0.85)', marginTop: 4, fontWeight: '500' },
  hoja: {
    backgroundColor: colors.groupedBackground,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 10,
    paddingHorizontal: 16,
  },
  agarradera: { width: 38, height: 5, borderRadius: 3, backgroundColor: 'rgba(60,60,67,0.25)', alignSelf: 'center', marginBottom: 16 },
  hojaTitulo: { ...type.title2, color: colors.label, marginLeft: 4, marginBottom: 14 },
  segmentedBox: { marginBottom: 22 },
  seccion: { marginHorizontal: 0, marginBottom: 20 },
});
