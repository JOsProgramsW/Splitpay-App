// Tema visual tipo iOS (Human Interface Guidelines de Apple), versión 2:
// colores de sistema sólidos, bordes definidos, sombras neutras y curvas de animación propias.
// Sin degradados llamativos: solo un brillo natural muy tenue en iconos y botones.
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
  tertiaryFill: 'rgba(118,118,128,0.12)', // relleno gris de iOS (botón Gray, pista del segmentado)
  pressed: '#E5E5EA',

  // Texto
  label: '#0B0B0F',
  secondaryLabel: '#6C6C70',
  tertiaryLabel: '#AEAEB2',

  // Bordes definidos (como el "hairline" de las tarjetas de iOS, un poco más marcado)
  separator: 'rgba(60,60,67,0.18)',
  border: 'rgba(60,60,67,0.14)',
};

// Colores de relleno para iconos y avatares (colores de sistema, sólidos)
export const tints = {
  blue: colors.blue,
  green: colors.green,
  orange: colors.orange,
  red: colors.red,
  indigo: colors.indigo,
  purple: colors.purple,
  teal: colors.teal,
  gray: colors.gray,
};
export type TintName = keyof typeof tints;

// NUEVO (mig3): color de cada modo, para que siempre se note dónde estás.
// Índigo = Mis gastos (solo tú) · Azul = un grupo (gastos compartidos).
export const colorDeModo = (esPersonal: boolean) => (esPersonal ? colors.indigo : colors.blue);

// Brillo natural: luz blanca muy tenue arriba que se desvanece (como los iconos de iOS).
export const sheen = ['rgba(255,255,255,0.18)', 'rgba(255,255,255,0)'] as const;

export const radius = {
  card: 16,
  tile: 9,
  button: 12, // botón grande (50 pt); el mediano usa 10 y el chico es cápsula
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

// Sombras neutras: suave para tarjetas y un poco más marcada para elementos elevados
// (mismas sombras que los estilos "iOS/Shadow Card" y "iOS/Shadow Button" del kit de Figma)
export const softShadow = Platform.select({
  ios: { shadowColor: '#000000', shadowOpacity: 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 4 } },
  web: { boxShadow: '0 1px 2px rgba(0,0,0,0.04), 0 4px 14px rgba(0,0,0,0.06)' } as object,
  default: { elevation: 2 },
});

export const raisedShadow = Platform.select({
  ios: { shadowColor: '#000000', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  web: { boxShadow: '0 1px 2px rgba(0,0,0,0.10), 0 4px 10px rgba(0,0,0,0.08)' } as object,
  default: { elevation: 3 },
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
export const tintePorTexto = (texto: string): TintName => {
  const lista: TintName[] = ['blue', 'indigo', 'teal']; // CAMBIO (mig2): solo azul y sus variantes
  let suma = 0;
  // hash sencillo (multiplicar por 31) para que nombres parecidos no repitan color
  for (const ch of texto) suma = (suma * 31 + ch.charCodeAt(0)) % 100003;
  return lista[suma % lista.length];
};
