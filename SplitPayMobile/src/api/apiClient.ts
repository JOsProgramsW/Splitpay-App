import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { storage } from '../utils/storage';

// En el navegador de la PC la API está en localhost.
// CAMBIO: en un teléfono (Expo Go) la IP de la PC se toma sola de la dirección del servidor de Expo
// (Constants.expoConfig.hostUri, ej. "10.23.148.144:8081"). Así no hay que editarla cada vez que
// cambia la red (casa, hotspot del celular, red de un compañero...).
// Si no se puede saber, se usa la IP escrita aquí abajo (ipconfig → "Dirección IPv4").
const IP_RESPALDO = '192.168.1.23';
const ipDeLaPc = (): string => {
  const hostUri = Constants.expoConfig?.hostUri ?? (Constants as any).expoGoConfig?.debuggerHost;
  const host = typeof hostUri === 'string' ? hostUri.split(':')[0] : undefined;
  return host && host !== 'localhost' ? host : IP_RESPALDO;
};
export const API_URL = Platform.OS === 'web' ? 'http://localhost:5000/api' : `http://${ipDeLaPc()}:5000/api`;
// En desarrollo se muestra en la terminal de Expo a qué dirección se conecta la app
if (__DEV__) console.log('API en uso:', API_URL);

const apiClient = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 8000,
});

apiClient.interceptors.request.use(async (config) => {
  const token = await storage.get('jwt_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // NUEVO (multigrupo): se manda el grupo seleccionado para que la API sepa en qué grupo trabajar
  const grupoActivo = await storage.get('grupo_activo_id');
  if (grupoActivo && config.headers) {
    config.headers['X-Grupo-Id'] = grupoActivo;
  }
  return config;
});

export default apiClient;
