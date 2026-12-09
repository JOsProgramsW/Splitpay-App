// NUEVO (multigrupo)
export interface MiGrupo {
  grupoId: number;
  nombreGrupo: string;
  descripcion?: string | null;
  codigoInvitacion: string;
  rol: 'Admin' | 'Miembro' | string;
  totalMiembros: number;
  deudaPendiente: number;
  esPersonal?: boolean; // NUEVO (mig2): "Mis gastos" de una sola persona
  uso?: string | null; // NUEVO (mig4): para qué es el grupo (plantilla)
}
