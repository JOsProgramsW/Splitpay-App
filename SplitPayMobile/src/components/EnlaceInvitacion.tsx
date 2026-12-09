import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { avisar, mensajeDeError } from '../utils/alerta';
import { tokenDeEnlace } from '../utils/invitacion';

// NUEVO (mig4): cuando la app se abre con un enlace de invitación (o al escanear el QR),
// une a la persona al grupo y la lleva a su pantalla principal.
// Si todavía no inició sesión, el enlace espera y se usa al entrar.
export function EnlaceInvitacion({ navegacion }: { navegacion: NavigationContainerRefWithCurrent<any> }) {
  const url = Linking.useURL();
  const { user, cambiarGrupo } = useAuth();
  const usado = useRef<string | null>(null);
  const listo = !!user && !!user.nombreCompleto?.trim();

  useEffect(() => {
    const token = url ? tokenDeEnlace(url) : null;
    if (!token || !listo || usado.current === token) return;
    usado.current = token;
    // En la web se quita el enlace de la barra para que no se use otra vez al recargar
    if (Platform.OS === 'web') globalThis.history?.replaceState({}, '', '/');

    (async () => {
      try {
        const g = await grupoService.unirseEnlace(token);
        await cambiarGrupo(g);
        // Inicio muestra abajo "Estás en <grupo>", así que no hace falta otro aviso
        if (navegacion.isReady()) navegacion.navigate('Tabs', { screen: 'Home' });
      } catch (error) {
        avisar('No se pudo unir', mensajeDeError(error, 'Pide un enlace nuevo.'));
      }
    })();
  }, [url, listo]);

  return null;
}
