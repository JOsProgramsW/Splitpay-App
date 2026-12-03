import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { Button, FadeIn, IconTile, Pressy, tap } from '../components/IOS';
import { GrupoEntradas, Entrada } from '../components/Entradas';
import { HeroSlides, Indicadores, SLIDES, useSlideActual } from '../components/HeroSlides';
import { colors, type } from '../theme/ios';
import { avisar } from '../utils/alerta';
import { useEsAncho } from '../utils/pantalla';

// CAMBIO (v8): las fotos solo están en la bienvenida. Crear cuenta e Iniciar sesión son formularios
// limpios (sin foto) y crear cuenta ya no pide el nombre: la app lo pide al entrar por primera vez.
// v7: logo arriba del título; separador «o» con Google y Apple (solo diseño).
// v6: fotos con un mismo tono azul, control de página de iOS, tipografía y márgenes de iOS.
// v5: bienvenida con fotos que cambian solas (cena, depa, viaje, súper), "Comenzar" e "Inicia sesión".

type Paso = 'inicio' | 'entrar' | 'registro';

// Logo: ícono de la app y nombre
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
  const esAncho = useEsAncho();
  const [actual, setActual] = useSlideActual();

  const [paso, setPaso] = useState<Paso>('inicio');
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const registro = paso === 'registro';

  const ir = (p: Paso) => {
    tap();
    setPaso(p);
  };

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      avisar('Faltan datos', 'Escribe tu correo y tu contraseña.');
      return;
    }
    if (registro && password.length < 6) {
      avisar('Contraseña muy corta', 'Usa al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = registro ? '/Auth/register' : '/Auth/login';
      const response = await apiClient.post(endpoint, { email: email.trim(), password });
      await signIn(response.data);
    } catch (error: any) {
      const msg = error.response?.data?.mensaje || 'No se pudo conectar con el servidor.';
      avisar(registro ? 'No se pudo crear la cuenta' : 'No se pudo iniciar sesión', msg);
    } finally {
      setLoading(false);
    }
  };

  // ----- Crear cuenta / Iniciar sesión: formulario limpio, sin foto (igual en teléfono y PC) -----
  if (paso !== 'inicio') {
    return (
      <View style={styles.fondo}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={[styles.formScroll, { paddingTop: insets.top, paddingBottom: insets.bottom + 8 }]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.formColumna}>
              {/* Barra de 44 pt con el botón atrás */}
              <View style={styles.barra}>
                <Pressable onPress={() => ir('inicio')} style={styles.atras} accessibilityRole="button" accessibilityLabel="Atrás" hitSlop={4}>
                  <Ionicons name="chevron-back" size={20} color={colors.label} style={{ marginLeft: -2 }} />
                </Pressable>
              </View>

              <FadeIn key={paso} style={styles.form}>
                <View>
                  <Text style={styles.titulo}>{registro ? 'Crea tu cuenta' : 'Inicia sesión'}</Text>
                  <Text style={styles.subtitulo}>
                    {registro ? 'Con tu correo y una contraseña. Tu nombre te lo pedimos después.' : 'Qué gusto verte de nuevo.'}
                  </Text>
                </View>

                <GrupoEntradas>
                  <Entrada
                    placeholder="Correo"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    value={email}
                    onChangeText={setEmail}
                    returnKeyType="next"
                  />
                  <Entrada
                    placeholder={registro ? 'Contraseña (mínimo 6)' : 'Contraseña'}
                    secureTextEntry
                    autoComplete={registro ? 'new-password' : 'current-password'}
                    textContentType={registro ? 'newPassword' : 'password'}
                    value={password}
                    onChangeText={setPassword}
                    onSubmitEditing={handleSubmit}
                    returnKeyType="go"
                  />
                </GrupoEntradas>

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
              </FadeIn>

              {/* El cambio de pantalla queda abajo, como en las apps de Apple */}
              <View style={{ flex: 1, minHeight: 24 }} />
              <Pressable onPress={() => ir(registro ? 'entrar' : 'registro')} style={styles.cambiar} accessibilityRole="button">
                <Text style={styles.cambiarTexto}>
                  {registro ? '¿Ya tienes cuenta? ' : '¿No tienes cuenta? '}
                  <Text style={styles.cambiarLink}>{registro ? 'Inicia sesión' : 'Crea una'}</Text>
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  // ----- Bienvenida: fotos con el mismo tono azul -----
  const slide = SLIDES[actual];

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

  // Control de página arriba a la derecha, en la barra de 44 pt
  const barraFotos = (paddingTop: number) => (
    <View style={[styles.barraFotos, { paddingTop }]}>
      <Indicadores actual={actual} onSelect={setActual} />
    </View>
  );

  // PC: foto a la izquierda, texto a la derecha
  if (esAncho) {
    return (
      <View style={[styles.fondo, styles.filaAncha]}>
        <StatusBar style="light" />
        <HeroSlides actual={actual} fundido={false} style={styles.heroAncho}>
          {barraFotos(12)}
        </HeroSlides>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.columnaAncha}>
          <View style={{ width: '100%', maxWidth: 420 }}>{bienvenida}</View>
        </ScrollView>
      </View>
    );
  }

  // Teléfono: la foto llena el espacio libre y se funde con el fondo; el texto queda abajo
  return (
    <View style={styles.fondo}>
      <StatusBar style="light" />
      <HeroSlides actual={actual} style={{ flex: 1 }}>
        {barraFotos(insets.top)}
      </HeroSlides>
      <View style={[styles.debajo, { paddingBottom: insets.bottom + 8 }]}>{bienvenida}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.groupedBackground },

  // ----- Bienvenida -----
  barraFotos: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 20, minHeight: 44 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 14 },
  logoTexto: { ...type.headline, color: colors.label },
  // El texto sube sobre el fundido de la foto, como en la referencia
  debajo: { marginTop: -44 },
  contenido: { paddingHorizontal: 20, gap: 16 },
  bloqueTexto: { minHeight: 194, justifyContent: 'flex-end', paddingBottom: 8 },
  filaAncha: { flexDirection: 'row', padding: 20, gap: 32 },
  heroAncho: { flex: 1, borderRadius: 28 },
  columnaAncha: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24, paddingRight: 4 },

  // ----- Textos (Large Title de 34 pt y Body de 17 pt) -----
  titulo: { ...type.largeTitle, fontWeight: '700', lineHeight: 40, color: colors.label },
  subtitulo: { ...type.body, color: colors.secondaryLabel, marginTop: 8, lineHeight: 23 },
  // Área táctil mínima de 44 pt
  cambiar: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  cambiarTexto: { ...type.subhead, color: colors.secondaryLabel },
  cambiarLink: { color: colors.blue, fontWeight: '600' },

  // ----- Formularios -----
  formScroll: { flexGrow: 1, alignItems: 'center' },
  formColumna: { flex: 1, width: '100%', maxWidth: 440, paddingHorizontal: 20 },
  barra: { height: 44, flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  atras: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.tertiaryFill, alignItems: 'center', justifyContent: 'center' },
  form: { gap: 20, marginTop: 16 },
  separador: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linea: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.separator },
  separadorTexto: { ...type.footnote, color: colors.secondaryLabel },
  // Mismo alto y radio que el botón principal (Apple pide que su botón no sea más chico que los demás)
  social: { borderRadius: 12 },
  socialFila: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  socialGoogle: { backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(60,60,67,0.29)' },
  socialApple: { backgroundColor: '#000000' },
  socialTexto: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2 },
});
