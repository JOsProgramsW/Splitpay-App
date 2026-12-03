import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable, useWindowDimensions } from 'react-native';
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
export default function NombreScreen() {
  const { actualizarNombre, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [nombre, setNombre] = useState('');
  const [guardando, setGuardando] = useState(false);
  const { height: alto } = useWindowDimensions();
  const [actual] = useSlideActual();
  const altoFranja = Math.max(insets.top + 120, Math.round(alto * 0.22));

  const guardar = async () => {
    const limpio = nombre.trim();
    if (!limpio) {
      avisar('Falta tu nombre', 'Escribe cómo quieres que te vean en tus grupos.');
      return;
    }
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
      <HeroSlides actual={actual} style={{ height: altoFranja }} />
      <KeyboardAvoidingView style={{ flex: 1, marginTop: -44 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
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
                <Text style={styles.subtitulo}>Así te verán las personas de tus grupos.</Text>
              </View>
              <GrupoEntradas>
                <Entrada
                  placeholder="Tu nombre"
                  autoFocus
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
            <Pressable onPress={signOut} style={styles.salir} accessibilityRole="button">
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
