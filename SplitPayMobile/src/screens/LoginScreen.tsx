import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { Section, Field, Button, FadeIn, tap } from '../components/IOS';
import { HeroSlides, Indicadores, SLIDES, useSlideActual } from '../components/HeroSlides';
import { colors, type } from '../theme/ios';
import { avisar } from '../utils/alerta';
import { useEsAncho } from '../utils/pantalla';

// CAMBIO (v5): bienvenida con fotos a pantalla completa que cambian solas (cena, depa, viaje, súper),
// botón "Comenzar" para crear cuenta e "Inicia sesión" para quien ya tiene una.
// Crear cuenta solo pide nombre, correo y contraseña; el grupo se arma después desde Inicio.

type Paso = 'inicio' | 'entrar' | 'registro';

const Logo: React.FC = () => (
  <View style={styles.logo}>
    <Text style={styles.logoTexto}>SplitPay</Text>
    <Text style={styles.logoSub}>GASTOS COMPARTIDOS</Text>
  </View>
);

export default function LoginScreen() {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const esAncho = useEsAncho();
  const [actual, setActual] = useSlideActual();

  const [paso, setPaso] = useState<Paso>('inicio');
  const [loading, setLoading] = useState(false);
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const registro = paso === 'registro';

  const ir = (p: Paso) => {
    tap();
    setPaso(p);
  };

  const handleSubmit = async () => {
    if (!email || !password || (registro && !nombreCompleto)) {
      avisar('Campos requeridos', 'Por favor completa los datos obligatorios.');
      return;
    }
    if (registro && password.length < 6) {
      avisar('Contraseña muy corta', 'Usa al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = registro ? '/Auth/register' : '/Auth/login';
      const payload = registro ? { nombreCompleto, email, password } : { email, password };
      const response = await apiClient.post(endpoint, payload);
      await signIn(response.data);
    } catch (error: any) {
      const msg = error.response?.data?.mensaje || 'No se pudo conectar con el servidor.';
      avisar(registro ? 'No se pudo crear la cuenta' : 'No se pudo iniciar sesión', msg);
    } finally {
      setLoading(false);
    }
  };

  const slide = SLIDES[actual];

  // ----- Contenido de cada paso -----

  const bienvenida = (
    <View style={styles.contenido}>
      <Indicadores actual={actual} onSelect={setActual} />
      {/* El texto cambia junto con la foto */}
      <FadeIn key={actual} style={{ minHeight: 150 }}>
        <Text style={styles.titulo}>{slide.titulo}</Text>
        <Text style={styles.subtitulo}>{slide.texto}</Text>
      </FadeIn>
      <Button title="Comenzar" onPress={() => ir('registro')} />
      <Pressable onPress={() => ir('entrar')} style={styles.cambiar} hitSlop={8} accessibilityRole="button">
        <Text style={styles.cambiarTexto}>
          ¿Ya tienes cuenta? <Text style={styles.cambiarLink}>Inicia sesión</Text>
        </Text>
      </Pressable>
    </View>
  );

  const formulario = (
    <FadeIn key={paso} style={styles.contenido}>
      <Text style={styles.titulo}>{registro ? 'Crea tu cuenta' : 'Qué gusto verte'}</Text>
      <Text style={[styles.subtitulo, { marginBottom: 22 }]}>
        {registro ? 'Solo necesitas tu nombre y un correo. El grupo lo armas después.' : 'Entra para ver tus grupos y lo que te toca pagar.'}
      </Text>

      <Section style={styles.seccion}>
        {registro ? (
          <Field label="Nombre" placeholder="Tu nombre" value={nombreCompleto} onChangeText={setNombreCompleto} autoComplete="name" />
        ) : null}
        <Field
          label="Correo"
          placeholder="correo@ejemplo.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
        />
        <Field
          label="Contraseña"
          placeholder={registro ? 'Mínimo 6 caracteres' : 'Requerida'}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={handleSubmit}
        />
      </Section>

      <Button title={registro ? 'Crear cuenta' : 'Iniciar sesión'} onPress={handleSubmit} loading={loading} />
      <Pressable onPress={() => ir(registro ? 'entrar' : 'registro')} style={styles.cambiar} hitSlop={8} accessibilityRole="button">
        <Text style={styles.cambiarTexto}>
          {registro ? '¿Ya tienes cuenta? ' : '¿No tienes cuenta? '}
          <Text style={styles.cambiarLink}>{registro ? 'Inicia sesión' : 'Crea una'}</Text>
        </Text>
      </Pressable>
    </FadeIn>
  );

  const atras =
    paso !== 'inicio' ? (
      <Pressable onPress={() => ir('inicio')} style={styles.atras} accessibilityLabel="Atrás" hitSlop={8}>
        <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
      </Pressable>
    ) : null;

  // ----- PC: foto a la izquierda, contenido a la derecha -----
  if (esAncho) {
    return (
      <View style={[styles.fondo, styles.filaAncha]}>
        <HeroSlides actual={actual} fundido={false} style={styles.heroAncho}>
          <View style={[styles.barra, { paddingTop: 22 }]}>
            {atras}
            <Logo />
          </View>
        </HeroSlides>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.columnaAncha} keyboardShouldPersistTaps="handled">
          {paso === 'inicio' ? bienvenida : formulario}
        </ScrollView>
      </View>
    );
  }

  // ----- Teléfono: foto arriba que se funde con el fondo -----
  return (
    <View style={styles.fondo}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <HeroSlides actual={actual} style={{ height: paso === 'inicio' ? Math.round(height * 0.6) : 260 }}>
            <View style={[styles.barra, { paddingTop: insets.top + 14 }]}>
              {atras}
              <Logo />
            </View>
          </HeroSlides>
          <View style={styles.debajo}>{paso === 'inicio' ? bienvenida : formulario}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.groupedBackground },

  barra: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  logo: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  logoTexto: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  logoSub: { color: 'rgba(255,255,255,0.75)', fontSize: 10, fontWeight: '700', letterSpacing: 1.6 },
  atras: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // El contenido sube un poco sobre el fundido de la foto, como en la referencia
  debajo: { marginTop: -36 },
  contenido: { paddingHorizontal: 20, gap: 14 },
  titulo: { fontSize: 34, fontWeight: '700', letterSpacing: -1, lineHeight: 39, color: colors.label },
  subtitulo: { ...type.body, color: colors.secondaryLabel, marginTop: 8, lineHeight: 23 },
  seccion: { marginHorizontal: 0, marginBottom: 4 },
  cambiar: { alignSelf: 'center', paddingVertical: 6 },
  cambiarTexto: { ...type.subhead, color: colors.secondaryLabel },
  cambiarLink: { color: colors.blue, fontWeight: '600' },

  filaAncha: { flexDirection: 'row', padding: 20, gap: 28 },
  heroAncho: { flex: 1, borderRadius: 28 },
  columnaAncha: { flexGrow: 1, justifyContent: "center", paddingVertical: 24 },
});
