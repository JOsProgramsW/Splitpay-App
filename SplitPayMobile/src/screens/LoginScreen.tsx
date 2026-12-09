import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Animated,
  Easing,
  Keyboard,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { Button, FadeIn, Pressy, tap, useReducedMotion } from '../components/IOS';
import { GrupoEntradas, Entrada } from '../components/Entradas';
import { HeroSlides, Indicadores, SLIDES, useSlideActual } from '../components/HeroSlides';
import { colors, motion, type } from '../theme/ios';
import { avisar } from '../utils/alerta';
import { useEsAncho } from '../utils/pantalla';

// CAMBIO (v9): una sola foto que nunca se desmonta. En la bienvenida ocupa la parte de arriba y,
// al tocar "Comenzar" o "Inicia sesión", se encoge suavemente a una franja (las fotos siguen pasando).
// El formulario queda centrado en el espacio libre y el cambio entre apartados es un fundido
// con un pequeño desplazamiento, no un corte.
// v8: formularios limpios; el nombre se pide al entrar por primera vez ("¿Cómo te llamas?").
// v7: logo arriba del título; separador «o» con Google y Apple (solo diseño).
// v6: fotos con un mismo tono azul, control de página de iOS, tipografía y márgenes de iOS.
// v5: bienvenida con fotos que cambian solas, "Comenzar" e "Inicia sesión".

type Paso = 'inicio' | 'entrar' | 'registro';

const DURACION_FOTO = 560; // la foto se encoge/crece
const SALIDA = 140; // el contenido anterior se desvanece
const ENTRADA = 380; // el contenido nuevo aparece

// Logo: ícono de la app y nombre
const Logo: React.FC = () => (
  <View style={styles.logo}>
    <Image source={require('../../assets/icon.png')} style={styles.logoIcono} />
    <Text style={styles.logoTexto}>SplitPay</Text>
  </View>
);

// Cambiar a true cuando Google y Apple estén conectados de verdad
const REDES_CONECTADAS = false;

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

// Botón atrás circular (sobre la foto es translúcido; sobre el fondo, gris de iOS)
const BotonAtras: React.FC<{ onPress: () => void; sobreFoto?: boolean }> = ({ onPress, sobreFoto }) => (
  <Pressable
    onPress={onPress}
    style={[styles.atras, sobreFoto ? styles.atrasFoto : styles.atrasFondo]}
    accessibilityRole="button"
    accessibilityLabel="Atrás"
    hitSlop={4}
  >
    <Ionicons name="chevron-back" size={20} color={sobreFoto ? '#FFFFFF' : colors.label} style={{ marginLeft: -2 }} />
  </Pressable>
);

export default function LoginScreen() {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const { height: alto } = useWindowDimensions();
  const esAncho = useEsAncho();
  const reducir = useReducedMotion();
  const [actual, setActual] = useSlideActual();

  const [paso, setPaso] = useState<Paso>('inicio');
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const registro = paso === 'registro';

  // fase: 0 = bienvenida (foto grande), 1 = formulario (franja). vista: opacidad del contenido.
  const fase = useRef(new Animated.Value(0)).current;
  const vista = useRef(new Animated.Value(1)).current;
  const cambiando = useRef(false);

  // Alto de la foto en el teléfono: en la bienvenida deja justo el espacio del texto;
  // en los formularios queda una franja de ~22 % de la pantalla
  const altoBienvenida = Math.max(alto * 0.42, alto - (372 + insets.bottom));
  const altoFranja = Math.max(insets.top + 120, Math.round(alto * 0.22));

  const ir = (p: Paso) => {
    if (p === paso || cambiando.current) return;
    Keyboard.dismiss();
    tap();
    cambiando.current = true;
    Animated.timing(fase, {
      toValue: p === 'inicio' ? 0 : 1,
      duration: reducir ? 0 : DURACION_FOTO,
      easing: Easing.bezier(0.32, 0.72, 0, 1), // curva de las hojas de iOS
      useNativeDriver: false, // anima el alto
    }).start();
    Animated.timing(vista, { toValue: 0, duration: SALIDA, easing: Easing.out(Easing.quad), useNativeDriver: motion.native }).start(() => {
      setPaso(p);
      Animated.timing(vista, { toValue: 1, duration: reducir ? 0 : ENTRADA, easing: motion.easeOut, useNativeDriver: motion.native }).start(
        () => (cambiando.current = false),
      );
    });
  };

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      avisar('Completa tus datos', 'Introduce tu correo y contraseña de manera correcta para continuar.');
      return;
    }
    if (registro && password.length < 6) {
      avisar(
        'Un poquito más y listo...', 'Tu contraseña necesita al menos 6 caracteres, añade algunos mas para poder crear tu cuenta.');
      return;
    }

    // El teclado se cierra antes de pasar a la siguiente pantalla; si se queda abierto
    // mientras cambia la pantalla, en iPhone el acomodo con el teclado brinca
    Keyboard.dismiss();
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

  // El contenido entra con fundido y sube 12 pt
  const estiloVista = {
    opacity: vista,
    transform: [{ translateY: vista.interpolate({ inputRange: [0, 1], outputRange: [reducir ? 0 : 12, 0] }) }],
  };

  // ----- Contenido -----
  const slide = SLIDES[actual];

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
    <View style={styles.form}>
      {esAncho ? <BotonAtras onPress={() => ir('inicio')} /> : null}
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

      {/* CAMBIO: Google y Apple se ocultan mientras no estén conectados (la gente los tocaba primero y no servían) */}
      {REDES_CONECTADAS ? (
        <>
          <View style={styles.separador}>
            <View style={styles.linea} />
            <Text style={styles.separadorTexto}>o</Text>
            <View style={styles.linea} />
          </View>
          <View style={{ gap: 10 }}>
            <BotonSocial marca="google" />
            <BotonSocial marca="apple" />
          </View>
        </>
      ) : null}
    </View>
  );

  const cambiarCuenta = (
    <Pressable onPress={() => ir(registro ? 'entrar' : 'registro')} style={styles.cambiar} accessibilityRole="button">
      <Text style={styles.cambiarTexto}>
        {registro ? '¿Ya tienes cuenta? ' : '¿No tienes cuenta? '}
        <Text style={styles.cambiarLink}>{registro ? 'Inicia sesión' : 'Crea una'}</Text>
      </Text>
    </Pressable>
  );

  // ----- PC: la foto se queda a la izquierda; a la derecha cambia el contenido, centrado -----
  if (esAncho) {
    return (
      <View style={[styles.fondo, styles.filaAncha]}>
        <StatusBar style="light" />
        <HeroSlides actual={actual} fundido={false} style={styles.heroAncho}>
          <View style={[styles.barraFotos, { paddingTop: 12, justifyContent: 'flex-end' }]}>
            <Indicadores actual={actual} onSelect={setActual} />
          </View>
        </HeroSlides>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.columnaAncha} keyboardShouldPersistTaps="handled">
          <Animated.View style={[{ width: '100%', maxWidth: 420 }, estiloVista]}>
            {paso === 'inicio' ? (
              bienvenida
            ) : (
              <View style={{ gap: 16 }}>
                {formulario}
                {cambiarCuenta}
              </View>
            )}
          </Animated.View>
        </ScrollView>
      </View>
    );
  }

  // ----- Teléfono -----
  const altoFoto = fase.interpolate({ inputRange: [0, 1], outputRange: [altoBienvenida, altoFranja] });
  const verPuntos = fase.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' });
  const verAtras = fase.interpolate({ inputRange: [0.5, 1], outputRange: [0, 1], extrapolate: 'clamp' });

  return (
    <View style={styles.fondo}>
      <StatusBar style="light" />
      {/* La foto: siempre la misma; solo cambia su alto */}
      <Animated.View style={{ height: altoFoto }}>
        <HeroSlides actual={actual} style={StyleSheet.absoluteFill} />
        <View style={[styles.barraFotos, { paddingTop: insets.top }]}>
          <Animated.View style={{ opacity: verAtras }} pointerEvents={paso === 'inicio' ? 'none' : 'auto'}>
            <BotonAtras onPress={() => ir('inicio')} sobreFoto />
          </Animated.View>
          <Animated.View style={{ opacity: verPuntos }} pointerEvents={paso === 'inicio' ? 'auto' : 'none'}>
            <Indicadores actual={actual} onSelect={setActual} />
          </Animated.View>
        </View>
      </Animated.View>

      <KeyboardAvoidingView style={styles.debajo} behavior="padding">{/* CAMBIO (mig3): también en Android (la app va de borde a borde y la ventana no se encoge) */}
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 8 }}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={paso !== 'inicio'}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[{ flex: 1 }, estiloVista]}>
            {paso === 'inicio' ? (
              // Bienvenida: el texto queda abajo, pegado al botón
              <View style={{ flex: 1, justifyContent: 'flex-end' }}>{bienvenida}</View>
            ) : (
              // Formulario: centrado en el espacio libre; el cambio de cuenta abajo
              <>
                <View style={styles.centro}>{formulario}</View>
                {cambiarCuenta}
              </>
            )}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.groupedBackground },

  // Barra de 44 pt sobre la foto: atrás a la izquierda, puntos a la derecha
  barraFotos: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, minHeight: 44 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 14 },
  logoIcono: { width: 30, height: 30, borderRadius: 7 },
  logoTexto: { ...type.headline, color: colors.label },
  // El contenido sube un poco sobre el fundido de la foto
  debajo: { flex: 1, marginTop: -44 },
  contenido: { paddingHorizontal: 20, gap: 16 },
  bloqueTexto: { minHeight: 194, justifyContent: 'flex-end', paddingBottom: 8 },
  centro: { flex: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  filaAncha: { flexDirection: 'row', padding: 20, gap: 32 },
  heroAncho: { flex: 1, borderRadius: 28 },
  columnaAncha: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24, paddingRight: 4 },

  // Textos (Large Title de 34 pt y Body de 17 pt)
  titulo: { ...type.largeTitle, fontWeight: '700', lineHeight: 40, color: colors.label },
  subtitulo: { ...type.body, color: colors.secondaryLabel, marginTop: 8, lineHeight: 23 },
  // Área táctil mínima de 44 pt
  cambiar: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  cambiarTexto: { ...type.subhead, color: colors.secondaryLabel },
  cambiarLink: { color: colors.blue, fontWeight: '600' },

  // Formularios
  form: { gap: 20, width: '100%', maxWidth: 440, alignSelf: 'center' },
  atras: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  atrasFoto: { backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.22)' },
  atrasFondo: { backgroundColor: colors.tertiaryFill },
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
