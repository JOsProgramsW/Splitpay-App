import * as Linking from 'expo-linking';

// NUEVO (mig4): enlaces de invitación.
// El enlace abre la app en "unirse" con el token: splitpay://unirse?t=... (en Expo Go, exp://IP:8081/--/unirse?t=...).

export const enlaceDeInvitacion = (token: string) => Linking.createURL('unirse', { queryParams: { t: token } });

// Saca el token de un enlace pegado o escaneado. Si no es un enlace, regresa null (es un código).
export const tokenDeEnlace = (texto: string): string | null => {
  const t = texto.trim().match(/[?&]t=([0-9a-fA-F]{32})/);
  return t ? t[1] : null;
};

// Opciones de duración del enlace (máximo 7 días)
export const duraciones = ['1h', '1d', '3d', '7d'] as const;
export type Duracion = (typeof duraciones)[number];
export const horasDe: Record<Duracion, number> = { '1h': 1, '1d': 24, '3d': 72, '7d': 168 };
export const nombreDuracion: Record<Duracion, string> = { '1h': '1 hora', '1d': '1 día', '3d': '3 días', '7d': '7 días' };

export const venceEl = (fecha: string) =>
  new Date(fecha).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
