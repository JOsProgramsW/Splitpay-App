// NUEVO (estado de cuenta)
import apiClient from '../api/apiClient';
import { EstadoCuenta } from '../types/estadoCuenta';

export const estadoCuentaService = {
  generar: async (desde: string, hasta: string, grupoIds: number[]): Promise<EstadoCuenta> => {
    // Se arma la query a mano para mandar grupoIds repetido: ?grupoIds=1&grupoIds=2
    const query = [`desde=${desde}`, `hasta=${hasta}`, ...grupoIds.map((id) => `grupoIds=${id}`)].join('&');
    const response = await apiClient.get<EstadoCuenta>(`/EstadoCuenta?${query}`);
    return response.data;
  },
};
