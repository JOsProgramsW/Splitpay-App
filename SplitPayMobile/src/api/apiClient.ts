import axios from 'axios';
import { NativeModules, Platform } from 'react-native';
import { storage } from '../utils/storage';

// En el navegador de la PC la API está en localhost.
// CAMBIO: en un teléfono (Expo Go) la IP de la PC se toma sola de la dirección desde donde Expo
// cargó la app (ej. http://172.20.10.3:8081/...). Así no hay que editarla cada vez que cambia la red.
// Si no se puede saber, se usa la IP escrita aquí abajo (ipconfig → "Dirección IPv4").
const IP_RESPALDO = '192.168.1.23';
const ipDeLaPc = (): string => {
  const url: string | undefined = NativeModules?.SourceCode?.scriptURL;
  const host = url?.match(/^https?:\/\/([^/:]+)/)?.[1];
  return host && host !== 'localhost' ? host : IP_RESPALDO;
};
export const API_URL = Platform.OS === 'web' ? 'http://localhost:5000/api' : `http://${ipDeLaPc()}:5000/api`;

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
