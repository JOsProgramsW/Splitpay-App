import apiClient from '../api/apiClient';
import { CuotaRevision } from '../types/gastos';

// NUEVO (registro de pagos)
export interface RespuestaPago {
  exito: boolean;
  mensaje: string;
  estadoPago?: string;
}

export const cuotaService = {
  // El miembro avisa que ya pagó su cuota (queda "En revisión")
  reportarPago: async (cuotaId: number, nota?: string): Promise<RespuestaPago> => {
    const response = await apiClient.post<RespuestaPago>(`/Cuotas/${cuotaId}/reportar`, { nota });
    return response.data;
  },

  // Solo admin: confirma el pago (queda "Pagado")
  aprobarPago: async (cuotaId: number): Promise<RespuestaPago> => {
    const response = await apiClient.post<RespuestaPago>(`/Cuotas/${cuotaId}/aprobar`);
    return response.data;
  },

  // Solo admin: no encontró el pago (vuelve a "Pendiente")
  rechazarPago: async (cuotaId: number): Promise<RespuestaPago> => {
    const response = await apiClient.post<RespuestaPago>(`/Cuotas/${cuotaId}/rechazar`);
    return response.data;
  },

  // Solo admin: pagos que esperan revisión en el grupo activo
  listarPorAprobar: async (): Promise<CuotaRevision[]> => {
    const response = await apiClient.get<CuotaRevision[]>('/Cuotas/revision');
    return response.data;
  },
};
