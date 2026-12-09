export interface CuotaDetalle {
  cuotaId: number;
  usuarioId: number;
  nombreUsuario: string;
  montoAsignado: number;
  estadoPago: 'Pendiente' | 'EnRevision' | 'Pagado' | string;
  fechaPago?: string | null; // NUEVO (registro de pagos)
  notaPago?: string | null;
  tieneComprobante?: boolean; // NUEVO (mig2)
}

// NUEVO (registro de pagos): cuota que un miembro reportó y espera revisión del admin
export interface CuotaRevision {
  cuotaId: number;
  gastoId: number;
  concepto: string;
  usuarioId: number;
  nombreUsuario: string;
  montoAsignado: number;
  estadoPago: string;
  fechaPago?: string | null;
  notaPago?: string | null;
  tieneComprobante?: boolean; // NUEVO (mig2)
}

export interface UpdateGastoRequest {
  concepto: string;
  descripcion?: string;
  montoTotal?: number;
  fechaGasto?: string;
  categoria?: string;
}

export interface GastoResponse {
  gastoId: number;
  concepto: string;
  descripcion?: string;
  categoria?: string | null;
  montoTotal: number;
  fechaGasto: string;
  creadoPor: string;
  pagadoPorId?: number | null; // NUEVO (pagos mixtos): miembro que pagó la cuenta (null = el grupo)
  pagadoPor?: string | null;
  totalCuotas: number;
  cuotasPagadas: number;
  creadoPorId?: number; // NUEVO (mig4)
  tieneTicket?: boolean; // NUEVO (mig4): la foto se pide aparte
  cuotas: CuotaDetalle[];
}

export interface CreateGastoRequest {
  concepto: string;
  descripcion?: string;
  categoria?: string;
  montoTotal: number;
  fechaGasto?: string;
  pagadoPorId?: number; // NUEVO (pagos mixtos): vacío = lo cobra el grupo
  participantesIds?: number[]; // NUEVO (pagos mixtos): vacío = entre todos
  montos?: { usuarioId: number; monto: number }[]; // NUEVO (mig3): cuánto paga alguien; el resto, partes iguales
}

export interface MiembroGrupo {
  usuarioId: number;
  nombreCompleto: string;
  email: string;
  rol: string;
  deudaPendiente?: number; // NUEVO (mig4): lo que aún debe en el grupo
  porCobrar?: number; // NUEVO (mig4): lo que otros le deben
}

// NUEVO (mig4): una deuda con una persona
export interface Saldo {
  usuarioId: number;
  nombre: string;
  monto: number;
  datosPago?: string | null; // NUEVO (mig4): cómo pagarle, solo si tú le debes
}

export interface GrupoResumen {
  grupoId: number;
  nombreGrupo: string;
  codigoInvitacion: string;
  deudaPendienteIndividual: number;
  totalPorRecaudarGrupo: number;
  totalRecaudadoGrupo: number;
  totalMiembros: number;
  miembros: MiembroGrupo[];
  esPersonal?: boolean; // NUEVO (mig2): "Mis gastos" (sin grupo)
  gastadoEsteMes?: number; // NUEVO (mig2)
  presupuestoMensual?: number | null; // NUEVO (mig3): lo define el admin; null = sin presupuesto
  teDeben?: number; // NUEVO (mig4)
  debes?: Saldo[]; // NUEVO (mig4): a quién le debes
  deudoresTuyos?: Saldo[]; // NUEVO (mig4): quién te debe
  cuentas?: Saldo[]; // NUEVO (mig4): neto con cada persona (+ te debe, − le debes)
}
