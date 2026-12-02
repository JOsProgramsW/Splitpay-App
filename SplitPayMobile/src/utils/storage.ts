// NUEVO: almacenamiento que funciona en teléfono y en navegador.
// En iOS/Android usa SecureStore (cifrado). En web SecureStore no existe, así que usa localStorage.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const esWeb = Platform.OS === 'web';

export const storage = {
  get: async (key: string): Promise<string | null> =>
    esWeb ? globalThis.localStorage?.getItem(key) ?? null : SecureStore.getItemAsync(key),

  set: async (key: string, value: string): Promise<void> => {
    if (esWeb) globalThis.localStorage?.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  },

  remove: async (key: string): Promise<void> => {
    if (esWeb) globalThis.localStorage?.removeItem(key);
    else await SecureStore.deleteItemAsync(key);
  },
};
