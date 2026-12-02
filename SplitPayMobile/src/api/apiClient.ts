import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

export const API_URL = 'http://192.168.100.12:5000/api';

const apiClient = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 8000,
});

apiClient.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('jwt_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // NUEVO (multigrupo): se manda el grupo seleccionado para que la API sepa en qué grupo trabajar
  const grupoActivo = await SecureStore.getItemAsync('grupo_activo_id');
  if (grupoActivo && config.headers) {
    config.headers['X-Grupo-Id'] = grupoActivo;
  }
  return config;
});

export default apiClient;
