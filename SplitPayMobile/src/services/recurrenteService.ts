// NUEVO (pagos periódicos)
import apiClient from '../api/apiClient';
import { CrearRecurrenteRequest, GastoRecurrente } from '../types/recurrentes';

export const recurrenteService = {
  listar: async (): Promise<GastoRecurrente[]> => {
    const response = await apiClient.get<GastoRecurrente[]>('/Recurrentes');
    return response.data;
  },

  crear: async (datos: CrearRecurrenteRequest): Promise<GastoRecurrente> => {
    const response = await apiClient.post<GastoRecurrente>('/Recurrentes', datos);
    return response.data;
  },

  cambiarEstado: async (id: number, activo: boolean): Promise<void> => {
    await apiClient.put(`/Recurrentes/${id}/estado`, { activo });
  },

  eliminar: async (id: number): Promise<void> => {
    await apiClient.delete(`/Recurrentes/${id}`);
  },
};
