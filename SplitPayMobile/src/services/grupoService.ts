// NUEVO (multigrupo)
import apiClient from '../api/apiClient';
import { MiGrupo } from '../types/grupos';

export const grupoService = {
  misGrupos: async (): Promise<MiGrupo[]> => {
    const response = await apiClient.get<MiGrupo[]>('/Grupos/mis-grupos');
    return response.data;
  },

  crearGrupo: async (nombreGrupo: string, descripcion?: string): Promise<MiGrupo> => {
    const response = await apiClient.post<MiGrupo>('/Grupos', { nombreGrupo, descripcion: descripcion?.trim() || null });
    return response.data;
  },

  // NUEVO (mig2): "Mis gastos" para usar la app sin grupo (se crea la primera vez)
  personal: async (): Promise<MiGrupo> => {
    const response = await apiClient.post<MiGrupo>('/Grupos/personal');
    return response.data;
  },

  // NUEVO (mig4): para qué es el grupo (plantilla). null = sin elegir. Solo el admin.
  definirUso: async (grupoId: number, uso: string | null): Promise<void> => {
    await apiClient.put(`/Grupos/${grupoId}/uso`, { uso });
  },

  // NUEVO (mig3): define o quita (null) el presupuesto mensual del grupo. Solo el admin.
  definirPresupuesto: async (grupoId: number, monto: number | null): Promise<void> => {
    await apiClient.put(`/Grupos/${grupoId}/presupuesto`, { monto });
  },

  // NUEVO (damc2): el admin cambia nombre y descripción
  actualizar: async (grupoId: number, nombreGrupo: string, descripcion: string | null): Promise<void> => {
    await apiClient.put(`/Grupos/${grupoId}`, { nombreGrupo, descripcion });
  },

  unirse: async (codigoInvitacion: string): Promise<MiGrupo> => {
    const response = await apiClient.post<MiGrupo>('/Grupos/unirse', { codigoInvitacion });
    return response.data;
  },

  // NUEVO (damc2): salir, expulsar y pasar la administración
  salir: async (grupoId: number): Promise<void> => {
    await apiClient.post(`/Grupos/${grupoId}/salir`);
  },

  expulsarMiembro: async (grupoId: number, miembroId: number): Promise<void> => {
    await apiClient.delete(`/Grupos/${grupoId}/miembros/${miembroId}`);
  },

  transferirAdministracion: async (grupoId: number, nuevoAdminId: number): Promise<void> => {
    await apiClient.put(`/Grupos/${grupoId}/transferir-administracion`, { nuevoAdminId });
  },

  // NUEVO (mig4): enlace o QR que vence en 1 a 168 horas, y unirse con él
  crearInvitacion: async (grupoId: number, horas: number): Promise<{ token: string; fechaExpira: string }> => {
    const response = await apiClient.post(`/Grupos/${grupoId}/invitaciones`, { horas });
    return response.data;
  },

  unirseEnlace: async (token: string): Promise<MiGrupo> => {
    const response = await apiClient.post<MiGrupo>('/Grupos/unirse-enlace', { token });
    return response.data;
  },
};
