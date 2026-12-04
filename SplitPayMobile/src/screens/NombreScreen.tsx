import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Animated,
  Easing,
  Keyboard,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { Button, FadeIn, IconTile } from '../components/IOS';
import { GrupoEntradas, Entrada } from '../components/Entradas';
import { HeroSlides, useSlideActual } from '../components/HeroSlides';
import { colors, type } from '../theme/ios';
import { avisar, mensajeDeError } from '../utils/alerta';

// NUEVO (v8): la primera vez que alguien entra sin nombre, se le pide aquí (crear cuenta ya no lo pide).
// Se guarda con PUT /api/Auth/nombre y luego pasa directo a Inicio.
// v9: misma franja de fotos que los formularios de entrada y el contenido centrado.
// v10 (arreglo): el campo ya no se enfoca solo al montar (en iPhone el teclado brincaba mientras
// cambiaba la pantalla); se enfoca cuando la pantalla ya entró. Con el teclado abierto la franja
// de fotos se encoge con la misma animación del teclado para que todo quepa sin encimarse.
// v11: "Usar otra cuenta" borra la cuenta recién creada (el registro no se terminó) y cierra la sesión.
export default function NombreScreen() {
  const { actualizarNombre, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [nombre, setNombre] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const { height: alto } = useWindowDimensions();
  const [actual] = useSlideActual();
  const altoFranja = Math.max(insets.top + 120, Math.round(alto * 0.22));
  const campo = useRef<React.ComponentRef<typeof TextInput>>(null);
  const franja = useRef(new Animated.Value(altoFranja)).current;

  // Enfocar el campo cuando la pantalla ya terminó de entrar
  useEffect(() => {
    const t = setTimeout(() => campo.current?.focus(), 550);
    return () => clearTimeout(t);
  }, []);

  // Con el teclado abierto la franja se encoge (y vuelve al cerrarlo), al ritmo del teclado
  useEffect(() => {
    const animar = (valor: number, duracion?: number) =>
      Animated.timing(franja, {
        toValue: valor,
        duration: duracion ?? 250,
        easing: Easing.bezier(0.32, 0.72, 0, 1),
        useNativeDriver: false,
      }).start();
    const ios = Platform.OS === 'ios';
    const abre = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => animar(insets.top + 56, e?.duration));
    const cierra = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => animar(altoFranja, e?.duration));
    return () => {
      abre.remove();
      cierra.remove();
    };
  }, [altoFranja, insets.top]);

  // Sin nombre el registro no se terminó: la cuenta se borra en la API y se regresa a la bienvenida.
  // Si la API no responde, igual se cierra la sesión (la cuenta sin nombre vuelve a pedir el nombre).
  const usarOtraCuenta = async () => {
    Keyboard.dismiss();
    setSaliendo(true);
    try {
      await apiClient.delete('/Auth/registro-incompleto');
    } catch {
      // nada: se cierra la sesión de todos modos
    }
    await signOut();
  };

  const guardar = async () => {
    const limpio = nombre.trim();
    if (!limpio) {
      avisar('Falta tu nombre', 'Escribe cómo quieres que te vean los demás usuarios.');
      return;
    }
    Keyboard.dismiss();
    setGuardando(true);
    try {
      const { data } = await apiClient.put('/Auth/nombre', { nombreCompleto: limpio });
      actualizarNombre(data.nombreCompleto ?? limpio);
    } catch (e) {
      avisar('No se pudo guardar', mensajeDeError(e, 'No se pudo conectar con el servidor.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <View style={styles.fondo}>
      <StatusBar style="light" />
      {/* Franja de las mismas fotos de la bienvenida */}
      <Animated.View style={{ height: franja }}>
        <HeroSlides actual={actual} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <KeyboardAvoidingView style={{ flex: 1, marginTop: -44 }} behavior="padding">{/* CAMBIO (mig3): también en Android (la app va de borde a borde y la ventana no se encoge) */}
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 8 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.columna}>
            <View style={{ flex: 1 }} />
            <FadeIn style={styles.form}>
              <IconTile icon="person" tint="blue" size={52} />
              <View>
                <Text style={styles.titulo}>¿Cómo te llamas?</Text>
                <Text style={styles.subtitulo}>Así te verán los demás usuarios.</Text>
              </View>
              <GrupoEntradas>
                <Entrada
                  ref={campo}
                  placeholder="Tu nombre"
                  autoCapitalize="words"
                  autoComplete="name"
                  textContentType="name"
                  value={nombre}
                  onChangeText={setNombre}
                  onSubmitEditing={guardar}
                  returnKeyType="done"
                />
              </GrupoEntradas>
              <Button title="Continuar" onPress={guardar} loading={guardando} disabled={!nombre.trim()} />
            </FadeIn>

            <View style={{ flex: 1, minHeight: 24 }} />
            <Pressable onPress={usarOtraCuenta} disabled={saliendo} style={[styles.salir, saliendo && { opacity: 0.4 }]} accessibilityRole="button">
              <Text style={styles.salirTexto}>Usar otra cuenta</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.groupedBackground },
  scroll: { flexGrow: 1, alignItems: 'center' },
  columna: { flex: 1, width: '100%', maxWidth: 440, paddingHorizontal: 20 },
  form: { gap: 20 },
  titulo: { ...type.largeTitle, fontWeight: '700', lineHeight: 40, color: colors.label },
  subtitulo: { ...type.body, color: colors.secondaryLabel, marginTop: 8, lineHeight: 23 },
  salir: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  salirTexto: { ...type.subhead, color: colors.blue, fontWeight: '600' },
});
