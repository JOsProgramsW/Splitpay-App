// NUEVO: utilidades de fechas sencillas (sin librerías externas). Formato AAAA-MM-DD.

const dosDigitos = (n: number) => (n < 10 ? '0' + n : String(n));

export const aISO = (d: Date) => `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;

export const hoyISO = () => aISO(new Date());

export const esFechaValida = (texto: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(texto) && !isNaN(new Date(texto + 'T00:00:00').getTime());

// Rangos rápidos para el estado de cuenta
export const rangoEsteMes = () => {
  const hoy = new Date();
  return { desde: aISO(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: aISO(hoy) };
};

export const rangoMesPasado = () => {
  const hoy = new Date();
  return {
    desde: aISO(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)),
    hasta: aISO(new Date(hoy.getFullYear(), hoy.getMonth(), 0)), // día 0 = último día del mes anterior
  };
};

export const rangoUltimos3Meses = () => {
  const hoy = new Date();
  return { desde: aISO(new Date(hoy.getFullYear(), hoy.getMonth() - 2, 1)), hasta: aISO(hoy) };
};

// NUEVO (mig2): "hace 5 min", "hace 2 h", "ayer" o "3 dic" (para la actividad de un gasto)
export const haceCuanto = (iso: string) => {
  const fecha = new Date(iso);
  const min = Math.round((Date.now() - fecha.getTime()) / 60000);
  if (min < 1) return 'justo ahora';
  if (min < 60) return `hace ${min} min`;
  const horas = Math.round(min / 60);
  if (horas < 24) return `hace ${horas} h`;
  if (horas < 48) return 'ayer';
  return fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
};

// NUEVO (mig2): "2026-12-01" → "1 dic 2026" (se arma con la fecha local para que no se recorra un día)
export const fechaLegible = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
};
