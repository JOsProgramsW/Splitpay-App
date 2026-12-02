import axios from 'axios';
import { Platform } from 'react-native';
import { storage } from '../utils/storage';

// En el navegador de la PC la API está en localhost.
// En un teléfono (Expo Go) hay que poner la IP de la PC en la red Wi-Fi (ipconfig → "Dirección IPv4").
export const API_URL = Platform.OS === 'web' ? 'http://localhost:5000/api' : 'http://192.168.199.61:5000/api';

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
