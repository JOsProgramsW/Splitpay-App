import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { Section, Field, Button, Segmented } from '../components/IOS';
import { colors, type } from '../theme/ios';

// CAMBIO (iOS): mismo flujo de login/registro, rediseñado con control segmentado y formulario agrupado.
export default function LoginScreen() {
  const { signIn } = useAuth();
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
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.logoBox}>
          <Text style={styles.logoIcon}>÷</Text>
        </View>
        <Text style={styles.logo}>SplitPay</Text>
        <Text style={styles.subtitle}>Gastos compartidos, sin complicaciones</Text>

        <View style={styles.segmentedBox}>
          <Segmented
            options={['Entrar', 'Registro'] as const}
            labels={{ Entrar: 'Iniciar sesión', Registro: 'Crear cuenta' }}
            value={modo}
            onChange={setModo}
          />
        </View>

        {isRegister && (
          <>
            <Section title="Tu grupo">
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
          </>
        )}

        <Section title="Cuenta">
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
          <Field label="Contraseña" placeholder="Requerida" secureTextEntry value={password} onChangeText={setPassword} />
        </Section>

        <View style={{ paddingHorizontal: 16 }}>
          <Button title={isRegister ? 'Crear cuenta' : 'Iniciar sesión'} onPress={handleSubmit} loading={loading} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', paddingVertical: 48, backgroundColor: colors.groupedBackground },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: colors.blue,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoIcon: { fontSize: 40, color: '#FFFFFF', fontWeight: '700' },
  logo: { ...type.largeTitle, textAlign: 'center', color: colors.label },
  subtitle: { ...type.subhead, textAlign: 'center', color: colors.secondaryLabel, marginTop: 4, marginBottom: 28 },
  segmentedBox: { marginHorizontal: 16, marginBottom: 24 },
});
