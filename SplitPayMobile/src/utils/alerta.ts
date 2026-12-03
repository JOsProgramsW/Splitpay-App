import { Alert, Platform } from 'react-native';

// NUEVO: en el navegador Alert.alert no muestra nada, así que ahí se usa window.alert / window.confirm.

export const avisar = (titulo: string, mensaje: string) => {
  if (Platform.OS === 'web') window.alert(`${titulo}\n\n${mensaje}`);
  else Alert.alert(titulo, mensaje);
};

// Devuelve true si el usuario acepta
export const confirmar = (titulo: string, mensaje: string, textoAceptar: string, destructivo = false): Promise<boolean> => {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${titulo}\n\n${mensaje}`));
  return new Promise((resolve) =>
    Alert.alert(titulo, mensaje, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: textoAceptar, style: destructivo ? 'destructive' : 'default', onPress: () => resolve(true) },
    ])
  );
};

// Mensaje de error que manda la API (o uno genérico)
export const mensajeDeError = (error: any, generico: string): string => error?.response?.data?.mensaje || generico;
