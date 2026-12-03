export interface UserSession {
  token: string;
  usuarioId: number;
  nombreCompleto: string;
  email: string;
  rol: 'Admin' | 'Miembro';
  grupoId: number | null; // CAMBIO: null si la cuenta aún no tiene grupo
  nombreGrupo: string;
  codigoInvitacion: string;
  esPersonal?: boolean; // NUEVO (mig2): su grupo principal es "Mis gastos"
}