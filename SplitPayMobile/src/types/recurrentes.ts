// NUEVO (pagos periódicos)
export type Frecuencia = 'Semanal' | 'Quincenal' | 'Mensual';

export interface GastoRecurrente {
  recurrenteId: number;
  concepto: string;
  descripcion?: string;
  montoTotal: number;
  frecuencia: Frecuencia;
  proximaFecha: string;
  activo: boolean;
}

export interface CrearRecurrenteRequest {
  concepto: string;
  descripcion?: string;
  montoTotal: number;
  frecuencia: Frecuencia;
  fechaInicio?: string; // AAAA-MM-DD
}
