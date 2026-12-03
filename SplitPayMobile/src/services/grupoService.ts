// NUEVO (multigrupo)
import apiClient from '../api/apiClient';
import { MiGrupo } from '../types/grupos';

export const grupoService = {
  misGrupos: async (): Promise<MiGrupo[]> => {
    const response = await apiClient.get<MiGrupo[]>('/Grupos/mis-grupos');
    return response.data;
  },

  crearGrupo: async (nombreGrupo: string): Promise<MiGrupo> => {
    const response = await apiClient.post<MiGrupo>('/Grupos', { nombreGrupo });
    return response.data;
  },

  // NUEVO (mig2): "Mis gastos" para usar la app sin grupo (se crea la primera vez)
  personal: async (): Promise<MiGrupo> => {
    const response = await apiClient.post<MiGrupo>('/Grupos/personal');
    return response.data;
  },

  unirse: async (codigoInvitacion: string): Promise<MiGrupo> => {
    const response = await apiClient.post<MiGrupo>('/Grupos/unirse', { codigoInvitacion });
    return response.data;
  },
};
