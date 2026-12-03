import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { Section, Field, Button, FadeIn, IconTile, Pressy, tap } from '../components/IOS';
import { HeroSlides, Indicadores, SLIDES, useSlideActual } from '../components/HeroSlides';
import { colors, type } from '../theme/ios';
import { avisar } from '../utils/alerta';
import { useEsAncho } from '../utils/pantalla';

// CAMBIO (v7): logo arriba del título; los formularios siguen la misma regla de espacio que la bienvenida
// (la foto llena lo que sobra y el contenido queda abajo); separador «o» con Google y Apple (solo diseño).
// v6: fotos con un mismo tono azul, barra de 44 pt con logo y control de página,
// tipografía y márgenes de iOS; la foto llena el espacio libre y el texto queda abajo.
// v5: bienvenida con fotos a pantalla completa que cambian solas (cena, depa, viaje, súper),
// botón "Comenzar" para crear cuenta e "Inicia sesión" para quien ya tiene una.
// Crear cuenta solo pide nombre, correo y contraseña; el grupo se arma después desde Inicio.

type Paso = 'inicio' | 'entrar' | 'registro';

// Logo: ícono de la app y nombre, justo arriba del título
const Logo: React.FC = () => (
  <View style={styles.logo}>
    <IconTile icon="pie-chart" tint="blue" size={30} />
    <Text style={styles.logoTexto}>SplitPay</Text>
  </View>
);

// Botones de Google y Apple (por ahora solo diseño: avisan que aún no están conectados)
const BotonSocial: React.FC<{ marca: 'google' | 'apple' }> = ({ marca }) => {
  const apple = marca === 'apple';
  const nombre = apple ? 'Apple' : 'Google';
  return (
    <Pressy
      onPress={() => avisar('Muy pronto', `El acceso con ${nombre} todavía no está conectado. Por ahora usa tu correo.`)}
      atenuar
      accessibilityLabel={`Continuar con ${nombre}`}
      style={[styles.social, apple ? styles.socialApple : styles.socialGoogle]}
    >
      <View style={styles.socialFila}>
        <Ionicons name={apple ? 'logo-apple' : 'logo-google'} size={apple ? 20 : 17} color={apple ? '#FFFFFF' : colors.label} />
        <Text style={[styles.socialTexto, { color: apple ? '#FFFFFF' : colors.label }]}>Continuar con {nombre}</Text>
      </View>
    </Pressy>
  );
};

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

  // El texto cambia junto con la foto; alto fijo para que el botón no brinque entre slides
  const bienvenida = (
    <View style={styles.contenido}>
      <View style={styles.bloqueTexto}>
        <Logo />
        <FadeIn key={actual}>
        <Text style={styles.titulo}>{slide.titulo}</Text>
        <Text style={styles.subtitulo}>{slide.texto}</Text>
        </FadeIn>
      </View>
      <Button title="Comenzar" onPress={() => ir('registro')} />
      <Pressable onPress={() => ir('entrar')} style={styles.cambiar} accessibilityRole="button">
        <Text style={styles.cambiarTexto}>
          ¿Ya tienes cuenta? <Text style={styles.cambiarLink}>Inicia sesión</Text>
        </Text>
      </Pressable>
    </View>
  );

  const formulario = (
    <FadeIn key={paso} style={styles.contenido}>
      <View>
        <Text style={styles.titulo}>{registro ? 'Crea tu cuenta' : 'Qué gusto verte'}</Text>
        <Text style={styles.subtitulo}>
          {registro ? 'Solo necesitas tu nombre y un correo. El grupo lo armas después.' : 'Entra para ver tus grupos y lo que te toca pagar.'}
        </Text>
      </View>

      <Section style={styles.seccion}>
        {registro ? (
          <Field label="Nombre" placeholder="Tu nombre" value={nombreCompleto} onChangeText={setNombreCompleto} autoComplete="name" textContentType="name" />
        ) : null}
        <Field
          label="Correo"
          placeholder="correo@ejemplo.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          value={email}
          onChangeText={setEmail}
        />
        <Field
          label="Contraseña"
          placeholder={registro ? 'Mínimo 6 caracteres' : 'Requerida'}
          secureTextEntry
          textContentType={registro ? 'newPassword' : 'password'}
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={handleSubmit}
        />
      </Section>

      <Button title={registro ? 'Crear cuenta' : 'Iniciar sesión'} onPress={handleSubmit} loading={loading} />

      <View style={styles.separador}>
        <View style={styles.linea} />
        <Text style={styles.separadorTexto}>o</Text>
        <View style={styles.linea} />
      </View>
      <View style={{ gap: 10 }}>
        <BotonSocial marca="google" />
        <BotonSocial marca="apple" />
      </View>

      <Pressable onPress={() => ir(registro ? 'entrar' : 'registro')} style={styles.cambiar} accessibilityRole="button">
        <Text style={styles.cambiarTexto}>
          {registro ? '¿Ya tienes cuenta? ' : '¿No tienes cuenta? '}
          <Text style={styles.cambiarLink}>{registro ? 'Inicia sesión' : 'Crea una'}</Text>
        </Text>
      </Pressable>
    </FadeIn>
  );

  // Barra de navegación sobre la foto (44 pt, como la de iOS):
  // bienvenida = logo a la izquierda y control de página a la derecha; formularios = botón atrás.
  const barra = (paddingTop: number) => (
    <View style={[styles.barra, { paddingTop }]}>
      <View style={[styles.barraFila, { flex: 1, justifyContent: 'space-between' }]}>
      {paso === 'inicio' ? (
        <>
          <View />
          <Indicadores actual={actual} onSelect={setActual} />
        </>
      ) : (
        <Pressable onPress={() => ir('inicio')} style={styles.atras} accessibilityRole="button" accessibilityLabel="Atrás" hitSlop={4}>
          <Ionicons name="chevron-back" size={20} color="#FFFFFF" style={{ marginLeft: -2 }} />
        </Pressable>
      )}
      </View>
    </View>
  );

  // ----- PC: foto a la izquierda, contenido a la derecha -----
  if (esAncho) {
    return (
      <View style={[styles.fondo, styles.filaAncha]}>
        <StatusBar style="light" />
        <HeroSlides actual={actual} fundido={false} style={styles.heroAncho}>
          {barra(12)}
        </HeroSlides>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.columnaAncha} keyboardShouldPersistTaps="handled">
          <View style={{ width: '100%', maxWidth: 420 }}>{paso === 'inicio' ? bienvenida : formulario}</View>
        </ScrollView>
      </View>
    );
  }

  // ----- Teléfono, bienvenida: la foto llena todo el espacio libre y se funde con el fondo -----
  if (paso === 'inicio') {
    return (
      <View style={styles.fondo}>
        <StatusBar style="light" />
        <HeroSlides actual={actual} style={{ flex: 1 }}>
          {barra(insets.top)}
        </HeroSlides>
        <View style={[styles.debajo, { paddingBottom: insets.bottom + 8 }]}>{bienvenida}</View>
      </View>
    );
  }

  // ----- Teléfono, formularios: foto más baja y el formulario se desplaza con el teclado -----
  return (
    <View style={styles.fondo}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 8 }}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <HeroSlides actual={actual} style={{ flex: 1, minHeight: 150 + insets.top }}>
            {barra(insets.top)}
          </HeroSlides>
          <View style={styles.debajo}>{formulario}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.groupedBackground },

  // Barra de navegación: 44 pt de alto y márgenes de 20 pt, alineada con el texto de abajo
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  barraFila: { height: 44, flexDirection: 'row', alignItems: 'center' },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 14 },
  logoTexto: { ...type.headline, color: colors.label },
  atras: {
    width: 36,
    height: 36,
    marginVertical: 4,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // El texto sube sobre el fundido de la foto, como en la referencia
  debajo: { marginTop: -44 },
  contenido: { paddingHorizontal: 20, gap: 16 },
  bloqueTexto: { minHeight: 194, justifyContent: 'flex-end', paddingBottom: 8 },
  // Large Title de iOS (34 pt) y Body (17 pt) en gris secundario
  titulo: { ...type.largeTitle, fontWeight: '700', lineHeight: 40, color: colors.label },
  subtitulo: { ...type.body, color: colors.secondaryLabel, marginTop: 8, lineHeight: 23 },
  seccion: { marginHorizontal: 0, marginBottom: 0 },
  separador: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linea: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.separator },
  separadorTexto: { ...type.footnote, color: colors.secondaryLabel },
  // Mismo alto y radio que el botón principal (Apple pide que su botón no sea más chico que los demás)
  social: { borderRadius: 12 },
  socialFila: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  socialGoogle: { backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(60,60,67,0.29)' },
  socialApple: { backgroundColor: '#000000' },
  socialTexto: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
  // Área táctil mínima de 44 pt
  cambiar: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  cambiarTexto: { ...type.subhead, color: colors.secondaryLabel },
  cambiarLink: { color: colors.blue, fontWeight: '600' },

  filaAncha: { flexDirection: 'row', padding: 20, gap: 32 },
  heroAncho: { flex: 1, borderRadius: 28 },
  columnaAncha: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24, paddingRight: 4 },
});
