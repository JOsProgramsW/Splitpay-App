import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Animated, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { Section, Field, Button, FadeIn, Avatar, Chip, Progress, IconTile, tap } from '../components/IOS';
import { colors, type, raisedShadow, softShadow, motion, formatMoney } from '../theme/ios';
import { avisar } from '../utils/alerta';
import { useEsAncho } from '../utils/pantalla';

// CAMBIO (v4): pantalla de bienvenida con una ilustración de tarjetas que muestra para qué sirve la app.
// Crear cuenta ya solo pide nombre, correo y contraseña; el grupo se crea o se une después desde Inicio.

// Ilustración: dos tarjetas apiladas (como en Wallet) con un gasto repartido entre amigos
const Ilustracion: React.FC = () => {
  const entrada = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(entrada, { toValue: 1, duration: 700, delay: 120, easing: motion.easeOut, useNativeDriver: motion.native }).start();
  }, []);
  const giro = entrada.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-4deg'] });
  const subir = entrada.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });

  return (
    <View style={styles.ilustracion}>
      {/* Tarjeta de atrás: clara y girada */}
      <Animated.View style={[styles.cartaAtras, softShadow, { opacity: entrada, transform: [{ rotate: giro }, { translateY: -14 }] }]}>
        <IconTile icon="home" tint="indigo" size={28} />
        <View style={{ flex: 1 }}>
          <Text style={styles.atrasTitulo}>Renta</Text>
          <Text style={styles.atrasSub}>Cada mes</Text>
        </View>
        <Text style={styles.atrasMonto}>{formatMoney(9000)}</Text>
      </Animated.View>

      {/* Tarjeta de enfrente: oscura, con el gasto repartido */}
      <Animated.View style={[styles.carta, raisedShadow, { opacity: entrada, transform: [{ translateY: subir }] }]}>
        <View style={styles.cartaFila}>
          <View style={styles.cartaPill}>
            <Ionicons name="restaurant" size={13} color="#FFFFFF" />
            <Text style={styles.cartaPillTexto}>Cena del viernes</Text>
          </View>
          <Text style={styles.cartaFecha}>Hoy</Text>
        </View>
        <Text style={styles.cartaMonto}>{formatMoney(1240)}</Text>
        <Text style={styles.cartaSub}>{formatMoney(310)} por persona</Text>

        <View style={[styles.cartaFila, { marginTop: 16 }]}>
          <View style={styles.avatares}>
            {['Ana Prueba', 'Beto Ruiz', 'Carla Díaz', 'Dani Soto'].map((n, i) => (
              <View key={n} style={[styles.avatarBorde, { marginLeft: i === 0 ? 0 : -9 }]}>
                <Avatar nombre={n} size={30} />
              </View>
            ))}
          </View>
          <Chip text="3 de 4 pagaron" color={colors.green} icon="checkmark" />
        </View>
        <View style={{ marginTop: 12 }}>
          <Progress value={0.75} color={colors.green} track="rgba(255,255,255,0.14)" height={5} />
        </View>
      </Animated.View>
    </View>
  );
};

export default function LoginScreen() {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const esAncho = useEsAncho();
  const [registro, setRegistro] = useState(false);
  const [loading, setLoading] = useState(false);

  const [nombreCompleto, setNombreCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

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
      // CAMBIO: el registro ya no pide grupo (TipoRegistro "SoloCuenta" es el valor por defecto en la API)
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

  const cambiarModo = () => {
    tap();
    setRegistro(!registro);
  };

  const portada = (
    <View style={esAncho ? styles.columnaPortada : null}>
      <Ilustracion />
      <FadeIn index={3} style={styles.textos}>
        <Text style={styles.marca}>SplitPay</Text>
        <Text style={styles.titulo}>Divide gastos sin perseguir a nadie</Text>
        <Text style={styles.subtitulo}>Registra lo que se compra, repártelo en partes y ve quién ya pagó.</Text>
      </FadeIn>
    </View>
  );

  const formulario = (
    <FadeIn index={5} style={esAncho ? styles.columnaForm : null}>
      <Section
        title={registro ? 'Crea tu cuenta' : 'Inicia sesión'}
        footer={registro ? 'Después podrás crear un grupo o unirte al de alguien con un código.' : undefined}
        style={styles.seccion}
      >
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

      <Pressable onPress={cambiarModo} style={styles.cambiar} accessibilityRole="button" hitSlop={8}>
        <Text style={styles.cambiarTexto}>
          {registro ? '¿Ya tienes cuenta? ' : '¿No tienes cuenta? '}
          <Text style={styles.cambiarLink}>{registro ? 'Inicia sesión' : 'Crea una'}</Text>
        </Text>
      </Pressable>
    </FadeIn>
  );

  return (
    <View style={styles.fondo}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            esAncho && styles.scrollAncho,
            { paddingTop: insets.top + (esAncho ? 48 : 28), paddingBottom: insets.bottom + 28 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {portada}
          {formulario}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.groupedBackground },
  scroll: { flexGrow: 1, paddingHorizontal: 20 },
  // En PC: ilustración a la izquierda y formulario a la derecha
  scrollAncho: { flexDirection: 'row', alignItems: 'center', gap: 40, justifyContent: 'center' },
  columnaPortada: { flex: 1 },
  columnaForm: { flex: 1 },

  ilustracion: { height: 274, justifyContent: 'flex-end', marginBottom: 26 },
  cartaAtras: {
    position: 'absolute',
    top: 6,
    left: 18,
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 14,
    paddingBottom: 60,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  atrasTitulo: { ...type.headline, color: colors.label },
  atrasSub: { ...type.footnote, color: colors.secondaryLabel },
  atrasMonto: { ...type.headline, color: colors.label, fontVariant: ['tabular-nums'] },

  carta: {
    backgroundColor: '#1C1C1E',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  cartaFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cartaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  cartaPillTexto: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  cartaFecha: { color: 'rgba(255,255,255,0.55)', fontSize: 13, fontWeight: '600' },
  cartaMonto: { color: '#FFFFFF', fontSize: 34, fontWeight: '800', letterSpacing: -0.8, marginTop: 14, fontVariant: ['tabular-nums'] },
  cartaSub: { color: 'rgba(255,255,255,0.6)', fontSize: 14, fontWeight: '500', marginTop: 2 },
  avatares: { flexDirection: 'row' },
  avatarBorde: { borderRadius: 17, borderWidth: 2, borderColor: '#1C1C1E' },

  textos: { marginBottom: 28 },
  marca: { fontSize: 15, fontWeight: '700', color: colors.blue, letterSpacing: 0.2 },
  titulo: { fontSize: 30, fontWeight: '800', letterSpacing: -0.8, color: colors.label, marginTop: 6, lineHeight: 35 },
  subtitulo: { ...type.body, color: colors.secondaryLabel, marginTop: 8, lineHeight: 23 },

  seccion: { marginHorizontal: 0, marginBottom: 18 },
  cambiar: { alignSelf: 'center', marginTop: 18, paddingVertical: 6 },
  cambiarTexto: { ...type.subhead, color: colors.secondaryLabel },
  cambiarLink: { color: colors.blue, fontWeight: '600' },
});
