import apiClient from '../api/apiClient';
import { CreateGastoRequest, GastoResponse, GrupoResumen, UpdateGastoRequest } from '../types/gastos';

export const gastoService = {
  miActividad: async (): Promise<{ grupoId: number; nombreGrupo: string; esPersonal: boolean; gasto: GastoResponse }[]> => {
    const response = await apiClient.get('/Gastos/mi-actividad');
    return response.data;
  },
  obtenerResumenGrupo: async (): Promise<GrupoResumen> => {
    const response = await apiClient.get<GrupoResumen>('/Grupos/resumen');
    return response.data;
  },

  listarGastos: async (estado?: string): Promise<GastoResponse[]> => {
    const params = estado && estado !== 'Todos' ? { estado } : {};
    const response = await apiClient.get<GastoResponse[]>('/Gastos', { params });
    return response.data;
  },

  crearGasto: async (datos: CreateGastoRequest): Promise<GastoResponse> => {
    const response = await apiClient.post<GastoResponse>('/Gastos', datos);
    return response.data;
  },

  // NUEVO: detalle y edición de un gasto
  obtenerGasto: async (gastoId: number): Promise<GastoResponse> => {
    const response = await apiClient.get<GastoResponse>(`/Gastos/${gastoId}`);
    return response.data;
  },

  actualizarGasto: async (gastoId: number, datos: UpdateGastoRequest): Promise<void> => {
    await apiClient.put(`/Gastos/${gastoId}`, datos);
  },

  eliminarGasto: async (gastoId: number): Promise<void> => {
    await apiClient.delete(`/Gastos/${gastoId}`);
  },

  // NUEVO (mig4): foto del ticket, aparte del gasto para que las listas no pesen
  ticket: async (gastoId: number): Promise<string> => {
    const response = await apiClient.get<{ foto: string }>(`/Gastos/${gastoId}/ticket`, { timeout: 30000 });
    return response.data.foto;
  },
  guardarTicket: async (gastoId: number, foto: string): Promise<void> => {
    await apiClient.put(`/Gastos/${gastoId}/ticket`, { foto }, { timeout: 30000 });
  },
  quitarTicket: async (gastoId: number): Promise<void> => {
    await apiClient.delete(`/Gastos/${gastoId}/ticket`);
  },

  // NUEVO (mig4): tus datos para que te paguen (banco, CLABE o tarjeta)
  datosPago: async (): Promise<string> => {
    const response = await apiClient.get<{ datosPago: string | null }>('/Auth/datos-pago');
    return response.data.datosPago ?? '';
  },
  guardarDatosPago: async (datosPago: string): Promise<string> => {
    const response = await apiClient.put<{ datosPago: string | null }>('/Auth/datos-pago', { datosPago });
    return response.data.datosPago ?? '';
  },
};
