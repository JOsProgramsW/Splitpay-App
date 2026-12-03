import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { Section, Field, Button, Segmented, FadeIn } from '../components/IOS';
import { colors, sheen, type, raisedShadow } from '../theme/ios';
import { avisar } from '../utils/alerta';

// CAMBIO (iOS v2): fondo gris agrupado de iOS, icono de app sólido con sombra y formulario en secciones.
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
      avisar('Campos requeridos', 'Por favor completa los datos obligatorios.');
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
      avisar('Error de autenticación', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.fondo}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + 28 }]}
          keyboardShouldPersistTaps="handled"
        >
          <FadeIn style={styles.marca}>
            {/* Icono de la app: azul sólido con brillo natural, como un ícono de iOS */}
            <View style={[styles.logoBox, raisedShadow]}>
              <View style={styles.logoInner}>
                <LinearGradient colors={sheen} style={StyleSheet.absoluteFill} pointerEvents="none" />
                <Ionicons name="pie-chart" size={40} color="#FFFFFF" />
              </View>
            </View>
            <Text style={styles.logo}>SplitPay</Text>
            <Text style={styles.subtitle}>Gastos compartidos, sin complicaciones</Text>
          </FadeIn>

          <FadeIn index={2}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.groupedBackground },
  scroll: { flexGrow: 1, paddingHorizontal: 16 },
  marca: { alignItems: 'center', marginBottom: 36 },
  logoBox: { borderRadius: 22, marginBottom: 18 },
  logoInner: {
    width: 84,
    height: 84,
    borderRadius: 22,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logo: { ...type.largeTitle, color: colors.label },
  subtitle: { ...type.subhead, color: colors.secondaryLabel, marginTop: 4 },
  segmentedBox: { marginBottom: 24 },
  seccion: { marginHorizontal: 0, marginBottom: 20 },
});
