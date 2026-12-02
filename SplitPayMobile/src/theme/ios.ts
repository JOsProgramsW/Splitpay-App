// NUEVO: Tema visual tipo iOS (basado en las Human Interface Guidelines de Apple).
// Colores "system" de iOS, fondo agrupado gris claro, tarjetas blancas con esquinas redondeadas
// y tipografía del sistema (San Francisco en iPhone, Roboto en Android).
import { Platform } from 'react-native';

export const colors = {
  // Colores de sistema iOS
  blue: '#007AFF',
  green: '#34C759',
  red: '#FF3B30',
  orange: '#FF9500',
  yellow: '#FFCC00',
  indigo: '#5856D6',
  teal: '#30B0C7',
  gray: '#8E8E93',

  // Fondos
  groupedBackground: '#F2F2F7', // systemGroupedBackground
  card: '#FFFFFF',              // secondarySystemGroupedBackground
  fill: '#E5E5EA',              // systemGray5 (segmentados, barras)

  // Texto
  label: '#000000',
  secondaryLabel: '#6C6C70',
  tertiaryLabel: '#AEAEB2',

  separator: '#C6C6C8',
};

export const radius = {
  card: 12,   // celdas "inset grouped"
  button: 12,
  pill: 999,
};

export const spacing = {
  screen: 16, // margen lateral estándar de iOS
  row: 12,
};

// Escala tipográfica de iOS (Dynamic Type, tamaño "Large")
export const type = {
  largeTitle: { fontSize: 34, fontWeight: '700' as const, letterSpacing: 0.37 },
  title2: { fontSize: 22, fontWeight: '700' as const },
  title3: { fontSize: 20, fontWeight: '600' as const },
  headline: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 17, fontWeight: '400' as const },
  callout: { fontSize: 16, fontWeight: '400' as const },
  subhead: { fontSize: 15, fontWeight: '400' as const },
  footnote: { fontSize: 13, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '400' as const },
};

// Sombra muy suave (iOS casi no usa sombras en listas, solo en tarjetas destacadas)
export const softShadow = Platform.select({
  ios: { shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  default: { elevation: 1 },
});

export const formatMoney = (n: number) =>
  '$' + n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
