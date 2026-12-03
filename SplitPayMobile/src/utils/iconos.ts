// NUEVO: icono de sistema y color para cada gasto según palabras de su concepto (método simple).
import { TintName } from '../theme/ios';
import { IconName } from '../components/IOS';

const reglas: { palabras: string[]; icon: IconName; tint: TintName }[] = [
  { palabras: ['renta', 'alquiler', 'depa', 'casa'], icon: 'home', tint: 'indigo' },
  { palabras: ['luz', 'cfe', 'electric'], icon: 'flash', tint: 'orange' },
  { palabras: ['internet', 'wifi', 'telmex', 'izzi', 'totalplay'], icon: 'wifi', tint: 'blue' },
  { palabras: ['agua'], icon: 'water', tint: 'teal' },
  { palabras: ['gas'], icon: 'flame', tint: 'red' },
  { palabras: ['super', 'despensa', 'comida', 'mandado', 'walmart'], icon: 'cart', tint: 'green' },
  { palabras: ['hotel', 'viaje', 'vuelo', 'avion', 'airbnb'], icon: 'airplane', tint: 'purple' },
  { palabras: ['netflix', 'spotify', 'disney', 'hbo', 'streaming'], icon: 'play', tint: 'red' },
  { palabras: ['uber', 'taxi', 'gasolina', 'transporte'], icon: 'car', tint: 'gray' },
];

export const iconoDeGasto = (concepto: string): { icon: IconName; tint: TintName } => {
  const texto = concepto.toLowerCase();
  const regla = reglas.find((r) => r.palabras.some((p) => texto.includes(p)));
  return regla ? { icon: regla.icon, tint: regla.tint } : { icon: 'receipt', tint: 'gray' };
};
