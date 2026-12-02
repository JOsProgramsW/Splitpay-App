// NUEVO (multigrupo)
export interface MiGrupo {
  grupoId: number;
  nombreGrupo: string;
  codigoInvitacion: string;
  rol: 'Admin' | 'Miembro' | string;
  totalMiembros: number;
  deudaPendiente: number;
}
