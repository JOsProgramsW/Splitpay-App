// NUEVO (estado de cuenta)
export interface MovimientoEstadoCuenta {
  gastoId: number;
  fecha: string;
  concepto: string;
  montoTotalGasto: number;
  miCuota: number;
  estadoPago: string;
}

export interface EstadoCuentaGrupo {
  grupoId: number;
  nombreGrupo: string;
  totalGastosGrupo: number;
  totalAsignado: number;
  totalPagado: number;
  totalPendiente: number;
  movimientos: MovimientoEstadoCuenta[];
}

export interface EstadoCuenta {
  nombreUsuario: string;
  desde: string;
  hasta: string;
  fechaGeneracion: string;
  totalAsignado: number;
  totalPagado: number;
  totalPendiente: number;
  grupos: EstadoCuentaGrupo[];
}
