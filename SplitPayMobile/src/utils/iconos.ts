// NUEVO: icono y color para cada gasto según palabras de su concepto (método simple).
import { GradientName } from '../theme/ios';

const reglas: { palabras: string[]; icon: string; gradient: GradientName }[] = [
  { palabras: ['renta', 'alquiler', 'depa', 'casa'], icon: '🏠', gradient: 'indigo' },
  { palabras: ['luz', 'cfe', 'electric'], icon: '💡', gradient: 'orange' },
  { palabras: ['internet', 'wifi', 'telmex', 'izzi', 'totalplay'], icon: '📶', gradient: 'blue' },
  { palabras: ['agua'], icon: '💧', gradient: 'teal' },
  { palabras: ['gas'], icon: '🔥', gradient: 'red' },
  { palabras: ['super', 'despensa', 'comida', 'mandado', 'walmart'], icon: '🛒', gradient: 'green' },
  { palabras: ['hotel', 'viaje', 'vuelo', 'avion', 'airbnb'], icon: '✈️', gradient: 'purple' },
  { palabras: ['netflix', 'spotify', 'disney', 'hbo', 'streaming'], icon: '🎬', gradient: 'red' },
  { palabras: ['uber', 'taxi', 'gasolina', 'transporte'], icon: '🚗', gradient: 'gray' },
];

export const iconoDeGasto = (concepto: string): { icon: string; gradient: GradientName } => {
  const texto = concepto.toLowerCase();
  const regla = reglas.find((r) => r.palabras.some((p) => texto.includes(p)));
  return regla ? { icon: regla.icon, gradient: regla.gradient } : { icon: '🧾', gradient: 'teal' };
};
