import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { Button, FadeIn, IconTile } from '../components/IOS';
import { GrupoEntradas, Entrada } from '../components/Entradas';
import { colors, type } from '../theme/ios';
import { avisar, mensajeDeError } from '../utils/alerta';

// NUEVO (v8): la primera vez que alguien entra sin nombre, se le pide aquí (crear cuenta ya no lo pide).
// Se guarda con PUT /api/Auth/nombre y luego pasa directo a Inicio.
export default function NombreScreen() {
  const { actualizarNombre, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [nombre, setNombre] = useState('');
  const [guardando, setGuardando] = useState(false);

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
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 8 }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.columna}>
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
