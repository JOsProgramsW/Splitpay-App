// NUEVO (mig3): cuánto le toca a cada quien en un gasto de grupo.
// Es la misma regla que ReglasPago.Repartir en la API: quien tiene un monto fijado paga eso y el resto
// del total se reparte en partes iguales entre los demás (el centavo sobrante va al primero).

export type Reparto = { montos: Record<number, number>; error: string | null };

const centavos = (n: number) => Math.round(n * 100);

export function repartir(total: number, participantes: number[], fijos: Record<number, number>): Reparto {
  const montos: Record<number, number> = {};
  const totalC = centavos(total);
  const conMonto = participantes.filter((id) => fijos[id] !== undefined);
  const libres = participantes.filter((id) => fijos[id] === undefined);
  const sumaC = conMonto.reduce((s, id) => s + centavos(fijos[id]), 0);
  conMonto.forEach((id) => (montos[id] = fijos[id]));

  if (libres.length === 0) {
    const error =
      sumaC === totalC ? null : `Los montos suman $${(sumaC / 100).toFixed(2)} y el gasto es de $${(totalC / 100).toFixed(2)}.`;
    return { montos, error };
  }

  const restoC = totalC - sumaC;
  if (conMonto.length > 0 && restoC < libres.length) {
    libres.forEach((id) => (montos[id] = 0));
    return { montos, error: 'Los montos puestos no dejan nada para repartir entre los demás.' };
  }

  const base = Math.floor(restoC / libres.length);
  const sobra = restoC - base * libres.length;
  libres.forEach((id, i) => (montos[id] = (base + (i === 0 ? sobra : 0)) / 100));
  return { montos, error: null };
}

/** Convierte lo que se escribe ("150", "150.5", "$1,200") en un monto con dos decimales, o null. */
export function leerMonto(texto: string): number | null {
  let limpio = texto.replace(/[$\s]/g, '');
  if (/^\d+,\d{1,2}$/.test(limpio)) limpio = limpio.replace(',', '.');
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(limpio)) limpio = limpio.replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null;
  const n = Number(limpio);
  if (!isFinite(n) || n <= 0 || n > 9999999.99) return null;
  return Math.round(n * 100) / 100;
}

// NUEVO: los campos de monto muestran "$" en cuanto se escribe algo y guardan solo los números
export const soloMonto = (texto: string) => texto.replace(/[^0-9.,]/g, '');
export const conSigno = (texto: string) => (texto ? `$${texto}` : '');
