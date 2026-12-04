import React from 'react';
import { View, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';
import { colors } from './src/theme/ios';
import { ANCHO_MAX } from './src/utils/pantalla';
import AlertHost from './src/components/AlertHost';

export default function App() {
  return (
    // CAMBIO (iOS v2): SafeAreaProvider para respetar la muesca/Dynamic Island en pantallas sin encabezado
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        {/* CAMBIO (PC): columna centrada con ancho máximo; en el teléfono no cambia nada */}
        <View style={styles.fondo}>
          <View style={styles.columna}>
            <AppNavigator />
            <AlertHost />
          </View>
        </View>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.groupedBackground, alignItems: 'center' },
  columna: { flex: 1, width: '100%', maxWidth: ANCHO_MAX },
});
