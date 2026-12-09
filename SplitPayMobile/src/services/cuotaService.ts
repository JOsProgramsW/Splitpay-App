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
  // CAMBIO (mig2): puede llevar la foto del comprobante (opcional)
  reportarPago: async (cuotaId: number, nota?: string, comprobante?: string | null): Promise<RespuestaPago> => {
    const response = await apiClient.post<RespuestaPago>(`/Cuotas/${cuotaId}/reportar`, { nota, comprobante: comprobante ?? undefined }, { timeout: 30000 });
    return response.data;
  },

  // NUEVO (mig2): la foto del comprobante ("data:image/jpeg;base64,...")
  comprobante: async (cuotaId: number): Promise<string> => {
    const response = await apiClient.get<{ comprobante: string }>(`/Cuotas/${cuotaId}/comprobante`, { timeout: 30000 });
    return response.data.comprobante;
  },

  // NUEVO (mig4): "Ya me pagó" con una persona: queda en ceros todo lo pendiente entre los dos
  saldar: async (otroId: number): Promise<RespuestaPago> => {
    const response = await apiClient.post<RespuestaPago>(`/Cuotas/saldar/${otroId}`);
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
