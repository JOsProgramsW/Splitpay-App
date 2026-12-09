import type { GastoResponse } from '../types/gastos';
import type { TintName } from '../theme/ios';
import type { IconName } from '../components/IOS';
import { categoriaDeGasto, type Categoria } from './iconos';

// NUEVO (mig3): cuentas del "Resumen del mes".
// Método simple: la app ya descarga los gastos del grupo; aquí solo se agrupan por mes y por categoría.
// El mes es el del teléfono (hora local), así un gasto de las 11 de la noche no se va al mes siguiente.

export interface CategoriaMes {
  nombre: Categoria;
  icon: IconName;
  tint: TintName;
  monto: number;
  porcentaje: number; // 0 a 100, respecto al total del mes
}

export interface ResumenMes {
  total: number; // lo que se gastó en el mes (en un grupo, lo que gastó todo el grupo)
  miParte: number; // la parte que le tocó a esta persona
  categorias: CategoriaMes[]; // de mayor a menor: las 6 más grandes y el resto junto en "Otros"
  mayor: GastoResponse | null; // el gasto más grande del mes
  totalMesAnterior: number;
  cantidad: number; // cuántos gastos hubo
}

const MAX_CATEGORIAS = 6;

export const nombreMes = (mes: number) =>
  ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][mes];

const esDelMes = (g: GastoResponse, anio: number, mes: number) => {
  const d = new Date(g.fechaGasto);
  return d.getFullYear() === anio && d.getMonth() === mes;
};

// Suma de lo gastado en un mes (se usa también para el aviso del presupuesto)
export const gastadoEnMes = (gastos: GastoResponse[], anio: number, mes: number) =>
  gastos.filter((g) => esDelMes(g, anio, mes)).reduce((s, g) => s + g.montoTotal, 0);

export function resumenDelMes(gastos: GastoResponse[], anio: number, mes: number, usuarioId: number): ResumenMes {
  const delMes = gastos.filter((g) => esDelMes(g, anio, mes));
  const total = delMes.reduce((s, g) => s + g.montoTotal, 0);
  const miParte = delMes.reduce(
    (s, g) => s + g.cuotas.filter((c) => c.usuarioId === usuarioId).reduce((t, c) => t + c.montoAsignado, 0),
    0
  );

  // Junta los montos por categoría
  const porCategoria = new Map<Categoria, CategoriaMes>();
  for (const g of delMes) {
    const cat = categoriaDeGasto(g.concepto, g.categoria);
    const actual = porCategoria.get(cat.nombre) ?? { ...cat, monto: 0, porcentaje: 0 };
    actual.monto += g.montoTotal;
    porCategoria.set(cat.nombre, actual);
  }
  // "Otros" siempre va al final y una sola vez: junta lo que no se reconoció y lo que no cabe en las 6
  const conocidas = [...porCategoria.values()].filter((c) => c.nombre !== 'Otros').sort((a, b) => b.monto - a.monto);
  const sinCategoria = porCategoria.get('Otros')?.monto ?? 0;
  const caben = sinCategoria > 0 || conocidas.length > MAX_CATEGORIAS ? MAX_CATEGORIAS - 1 : MAX_CATEGORIAS;
  const resto = sinCategoria + conocidas.slice(caben).reduce((s, c) => s + c.monto, 0);
  let categorias = conocidas.slice(0, caben);
  if (resto > 0) categorias.push({ nombre: 'Otros', icon: 'receipt', tint: 'gray', monto: resto, porcentaje: 0 });
  categorias = categorias.map((c) => ({ ...c, porcentaje: total > 0 ? Math.round((c.monto / total) * 100) : 0 }));

  const mayor = delMes.reduce<GastoResponse | null>((m, g) => (!m || g.montoTotal > m.montoTotal ? g : m), null);
  const anterior = mes === 0 ? { anio: anio - 1, mes: 11 } : { anio, mes: mes - 1 };

  return { total, miParte, categorias, mayor, totalMesAnterior: gastadoEnMes(gastos, anterior.anio, anterior.mes), cantidad: delMes.length };
}

// "1,500.50" o "$1500" → 1500.5. Regresa null si está vacío, no es número o no es mayor que 0.
export function parsearMonto(texto: string): number | null {
  const limpio = texto.replace(/[$\s,]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null;
  const n = Number(limpio);
  return n > 0 ? n : null;
}

// ¿Con este gasto se cruzó el 80 % o el 100 % del presupuesto? (se avisa una sola vez por cada línea)
export function umbralCruzado(antes: number, despues: number, presupuesto: number | null | undefined): 80 | 100 | null {
  if (!presupuesto || presupuesto <= 0) return null;
  if (antes < presupuesto && despues >= presupuesto) return 100;
  if (antes < presupuesto * 0.8 && despues >= presupuesto * 0.8) return 80;
  return null;
}
