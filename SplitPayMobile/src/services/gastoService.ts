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
};
