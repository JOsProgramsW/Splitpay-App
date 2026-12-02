// Tema visual tipo iOS (Human Interface Guidelines de Apple), versión 2 "con vida":
// colores de sistema más saturados, degradados, bordes definidos, sombras con color
// y curvas de animación propias.
import { Easing, Platform } from 'react-native';

export const colors = {
  // Colores de sistema iOS
  blue: '#007AFF',
  green: '#34C759',
  red: '#FF3B30',
  orange: '#FF9500',
  yellow: '#FFCC00',
  indigo: '#5856D6',
  purple: '#AF52DE',
  pink: '#FF2D55',
  teal: '#30B0C7',
  mint: '#00C7BE',
  gray: '#8E8E93',

  // Fondos
  groupedBackground: '#F2F2F7',
  card: '#FFFFFF',
  fill: '#E9E9EE',
  pressed: '#E5E5EA',

  // Texto
  label: '#0B0B0F',
  secondaryLabel: '#6C6C70',
  tertiaryLabel: '#AEAEB2',

  // Bordes definidos (como el "hairline" de las tarjetas de iOS, un poco más marcado)
  separator: 'rgba(60,60,67,0.18)',
  border: 'rgba(60,60,67,0.14)',
};

// Degradados (de arriba-izquierda a abajo-derecha)
export const gradients = {
  primary: ['#2F8CFF', '#5B5BF0'] as const,  // azul → índigo (tarjeta principal, botones)
  blue: ['#3D9BFF', '#0066E0'] as const,
  green: ['#3DDC6B', '#1FB257'] as const,
  orange: ['#FFB340', '#FF7A00'] as const,
  red: ['#FF6B6B', '#FF2D55'] as const,
  indigo: ['#7A78FF', '#4B48D6'] as const,
  purple: ['#C77DFF', '#8E3BD9'] as const,
  teal: ['#4FD8E6', '#1E9EB8'] as const,
  gray: ['#B5B5BB', '#8E8E93'] as const,
};
export type GradientName = keyof typeof gradients;

export const radius = {
  card: 16,
  tile: 9,
  button: 14,
  pill: 999,
};

export const spacing = {
  screen: 16,
  row: 12,
};

// Escala tipográfica de iOS. Los títulos llevan tracking negativo, como SF Pro Display.
export const type = {
  largeTitle: { fontSize: 34, fontWeight: '800' as const, letterSpacing: -0.6 },
  title1: { fontSize: 28, fontWeight: '700' as const, letterSpacing: -0.5 },
  title2: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.3 },
  title3: { fontSize: 20, fontWeight: '600' as const, letterSpacing: -0.2 },
  headline: { fontSize: 17, fontWeight: '600' as const, letterSpacing: -0.2 },
  body: { fontSize: 17, fontWeight: '400' as const, letterSpacing: -0.2 },
  callout: { fontSize: 16, fontWeight: '400' as const },
  subhead: { fontSize: 15, fontWeight: '400' as const },
  footnote: { fontSize: 13, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '500' as const },
};

// Sombras: suave para tarjetas y "con color" para elementos destacados
export const softShadow = Platform.select({
  ios: { shadowColor: '#1C1C3C', shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  web: { boxShadow: '0 4px 14px rgba(28,28,60,0.07)' } as object,
  default: { elevation: 2 },
});

export const glowShadow = (color: string) =>
  Platform.select({
    ios: { shadowColor: color, shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
    web: { boxShadow: `0 10px 24px ${color}55` } as object,
    default: { elevation: 6 },
  });

// Curvas y tiempos de animación (rápidos: la UI responde de inmediato)
export const motion = {
  easeOut: Easing.bezier(0.23, 1, 0.32, 1), // entradas y respuesta a toques
  pressIn: 110,
  pressOut: 180,
  enter: 320,
  stagger: 45,
  native: Platform.OS !== 'web', // en web el driver nativo no existe
};

export const formatMoney = (n: number) =>
  '$' + n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const iniciales = (nombre?: string) =>
  (nombre ?? '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

// Color estable por texto (para avatares de grupos)
export const gradientePorTexto = (texto: string): GradientName => {
  const lista: GradientName[] = ['blue', 'indigo', 'purple', 'teal', 'orange', 'green', 'red'];
  let suma = 0;
  // hash sencillo (multiplicar por 31) para que nombres parecidos no repitan color
  for (const ch of texto) suma = (suma * 31 + ch.charCodeAt(0)) % 100003;
  return lista[suma % lista.length];
};
