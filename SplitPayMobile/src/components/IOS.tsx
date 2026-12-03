// Componentes reutilizables con estética iOS, versión 2 "con vida".
// Principios: todo lo que se toca responde (escala 0.97 + vibración ligera), lo que aparece entra
// con un desvanecido corto y escalonado, y las tarjetas tienen borde definido y sombra suave.
//
// - Pressy:     envoltorio que encoge al presionar (feedback inmediato)
// - FadeIn:     entrada con desvanecido + desplazamiento de 10 px (escalonable con "index")
// - IconTile:   cuadrito de color sólido con icono de sistema (como en Ajustes de iOS)
// - Avatar:     círculo con iniciales
// - Section:    lista "inset grouped" (encabezado + tarjeta con borde)
// - Row:        celda de lista
// - Button:     botón sólido con brillo tenue y sombra neutra
// - Segmented:  control segmentado con indicador que se desliza
// - Field:      campo de texto dentro de una celda
// - Chip:       etiqueta de color
// - Progress:   barra de progreso animada
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ViewStyle,
  StyleProp,
  ActivityIndicator,
  TextInput,
  TextInputProps,
  Animated,
  Platform,
  AccessibilityInfo,
  LayoutChangeEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors, tints, TintName, sheen, radius, spacing, type, motion, raisedShadow, softShadow, iniciales, tintePorTexto } from '../theme/ios';

/** Nombre de un icono de sistema (Ionicons, estilo iOS). */
export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Capa de brillo natural (blanco tenue arriba → transparente). */
const Brillo = () => <LinearGradient colors={sheen} style={StyleSheet.absoluteFill} pointerEvents="none" />;

// ---------- utilidades ----------

/** Vibración ligera al tocar (solo en teléfono). */
export const tap = (fuerte = false) => {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(fuerte ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

/** Respeta "Reducir movimiento" de Accesibilidad. */
function useReducedMotion() {
  const [reducir, setReducir] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReducir).catch(() => {});
  }, []);
  return reducir;
}

// ---------- Pressy ----------

export const Pressy: React.FC<{
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  escala?: number;
  haptic?: boolean;
  accessibilityLabel?: string;
}> = ({ onPress, onLongPress, disabled, style, children, escala = 0.97, haptic = true, accessibilityLabel }) => {
  const s = useRef(new Animated.Value(1)).current;
  const animar = (a: number, d: number) =>
    Animated.timing(s, { toValue: a, duration: d, easing: motion.easeOut, useNativeDriver: motion.native }).start();

  return (
    <Pressable
      onPress={() => {
        if (haptic) tap();
        onPress?.();
      }}
      onLongPress={onLongPress}
      disabled={disabled || (!onPress && !onLongPress)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => animar(escala, motion.pressIn)}
      onPressOut={() => animar(1, motion.pressOut)}
    >
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
};

// ---------- FadeIn ----------

export const FadeIn: React.FC<{ index?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }> = ({
  index = 0,
  style,
  children,
}) => {
  const reducir = useReducedMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: motion.enter,
      delay: Math.min(index, 8) * motion.stagger, // escalonado corto, sin bloquear
      easing: motion.easeOut,
      useNativeDriver: motion.native,
    }).start();
  }, []);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [reducir ? 0 : 10, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>;
};

// ---------- IconTile / Avatar / Chip ----------

export const IconTile: React.FC<{ icon: IconName; tint?: TintName; size?: number }> = ({ icon, tint = 'blue', size = 30 }) => (
  <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.27, backgroundColor: tints[tint] }]}>
    <Brillo />
    <Ionicons name={icon} size={size * 0.56} color="#FFFFFF" />
  </View>
);

export const Avatar: React.FC<{ nombre: string; size?: number; tint?: TintName }> = ({ nombre, size = 40, tint }) => (
  <View style={[styles.tile, { width: size, height: size, borderRadius: size / 2, backgroundColor: tints[tint ?? tintePorTexto(nombre)] }]}>
    <Brillo />
    <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: size * 0.38, letterSpacing: -0.3 }}>{iniciales(nombre)}</Text>
  </View>
);

export const Chip: React.FC<{ text: string; color?: string; solid?: boolean; icon?: IconName }> = ({ text, color = colors.blue, solid, icon }) => (
  <View style={[styles.chip, { backgroundColor: solid ? color : color + '1F' }]}>
    {icon ? <Ionicons name={icon} size={11} color={solid ? '#FFFFFF' : color} /> : null}
    <Text style={[styles.chipText, { color: solid ? '#FFFFFF' : color }]}>{text}</Text>
  </View>
);

// ---------- Progress ----------

export const Progress: React.FC<{ value: number; color?: string; track?: string; height?: number }> = ({
  value,
  color = colors.blue,
  track = colors.fill,
  height = 6,
}) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    // Animación de ancho (no admite driver nativo); es poco frecuente, así que es aceptable
    Animated.timing(v, { toValue: Math.max(0, Math.min(1, value)), duration: 600, easing: motion.easeOut, useNativeDriver: false }).start();
  }, [value]);
  const width = v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={{ width, height: '100%', borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
};

// ---------- Section / Row ----------

export const Section: React.FC<{
  title?: string;
  footer?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  index?: number;
}> = ({ title, footer, children, style, index = 0 }) => {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <FadeIn index={index} style={[styles.section, style]}>
      {title ? <Text style={styles.sectionTitle}>{title.toUpperCase()}</Text> : null}
      {items.length > 0 ? (
        <View style={styles.sectionCard}>
          {items.map((child, i) => (
            <View key={i}>
              {child}
              {i < items.length - 1 ? <View style={styles.separator} /> : null}
            </View>
          ))}
        </View>
      ) : null}
      {footer ? <Text style={styles.sectionFooter}>{footer}</Text> : null}
    </FadeIn>
  );
};

export const Row: React.FC<{
  title: string;
  subtitle?: string;
  value?: string;
  valueColor?: string;
  icon?: IconName;
  tint?: TintName;
  left?: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  chevron?: boolean;
  right?: React.ReactNode;
  destructive?: boolean;
}> = ({ title, subtitle, value, valueColor, icon, tint, left, onPress, onLongPress, chevron, right, destructive }) => (
  <Pressable
    onPress={() => {
      if (onPress) {
        tap();
        onPress();
      }
    }}
    onLongPress={onLongPress}
    disabled={!onPress && !onLongPress}
    style={({ pressed }) => [styles.row, pressed && (onPress || onLongPress) ? { backgroundColor: colors.pressed } : null]}
  >
    {left ?? (icon ? <IconTile icon={icon} tint={tint} /> : null)}
    <View style={{ flex: 1 }}>
      <Text style={[styles.rowTitle, destructive && { color: colors.red, fontWeight: '500' }]} numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={styles.rowSubtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      ) : null}
    </View>
    {value ? <Text style={[styles.rowValue, valueColor ? { color: valueColor, fontWeight: '600' } : null]}>{value}</Text> : null}
    {right}
    {chevron ?? !!onPress ? <Ionicons name="chevron-forward" size={17} color={colors.tertiaryLabel} /> : null}
  </Pressable>
);

// ---------- Button ----------

export const Button: React.FC<{
  title: string;
  onPress: () => void;
  variant?: 'filled' | 'tinted' | 'plain' | 'destructive';
  color?: string;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ title, onPress, variant = 'filled', color = colors.blue, loading, disabled, style }) => {
  const fg = variant === 'filled' ? '#FFFFFF' : variant === 'destructive' ? colors.red : colors.blue;
  const contenido = loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>;

  if (variant === 'filled') {
    return (
      <Pressy onPress={onPress} disabled={disabled || loading} style={[raisedShadow, { borderRadius: radius.button, opacity: disabled ? 0.5 : 1 }, style]}>
        <View style={[styles.button, { backgroundColor: color, overflow: 'hidden' }]}>
          <Brillo />
          {contenido}
        </View>
      </Pressy>
    );
  }

  const bg = variant === 'tinted' ? '#007AFF14' : variant === 'destructive' ? '#FF3B3014' : 'transparent';
  const borde = variant === 'tinted' ? '#007AFF33' : variant === 'destructive' ? '#FF3B3033' : 'transparent';
  return (
    <Pressy onPress={onPress} disabled={disabled || loading} style={[styles.button, { backgroundColor: bg, borderWidth: 1, borderColor: borde }, style]}>
      {contenido}
    </Pressy>
  );
};

// ---------- Segmented (indicador deslizante) ----------

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  labels,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  labels?: Partial<Record<T, string>>;
}) {
  const [ancho, setAncho] = useState(0);
  const indice = Math.max(0, options.indexOf(value));
  const x = useRef(new Animated.Value(indice)).current;

  useEffect(() => {
    // Resorte sin rebote: se siente físico pero no "juguetón"
    Animated.spring(x, { toValue: indice, useNativeDriver: motion.native, speed: 22, bounciness: 0 }).start();
  }, [indice]);

  const segmento = ancho > 0 ? (ancho - 4) / options.length : 0;
  const onLayout = (e: LayoutChangeEvent) => setAncho(e.nativeEvent.layout.width);

  return (
    <View style={styles.segmented} onLayout={onLayout}>
      {segmento > 0 ? (
        <Animated.View
          style={[
            styles.thumb,
            { width: segmento, transform: [{ translateX: Animated.multiply(x, segmento) }] },
          ]}
        />
      ) : null}
      {options.map((opt) => {
        const active = opt === value;
        return (
          <Pressable
            key={opt}
            onPress={() => {
              if (!active) Platform.OS !== 'web' && Haptics.selectionAsync().catch(() => {});
              onChange(opt);
            }}
            style={styles.segment}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]} numberOfLines={1}>
              {labels?.[opt] ?? opt}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Field ----------

export const Field: React.FC<TextInputProps & { label: string }> = ({ label, style, onFocus, onBlur, ...props }) => {
  const [foco, setFoco] = useState(false);
  return (
    <View style={styles.row}>
      <Text style={[styles.rowTitle, { width: 104 }, foco && { color: colors.blue, fontWeight: '600' }]}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.tertiaryLabel}
        selectionColor={colors.blue}
        onFocus={(e) => {
          setFoco(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFoco(false);
          onBlur?.(e);
        }}
        style={[
          styles.fieldInput,
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          props.multiline ? { minHeight: 60, textAlignVertical: 'top' } : null,
          style,
        ]}
        {...props}
      />
    </View>
  );
};

// ---------- estilos ----------

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
  chipText: { fontSize: 12, fontWeight: '700', letterSpacing: -0.1 },

  section: { marginHorizontal: spacing.screen, marginBottom: 26 },
  sectionTitle: { fontSize: 13, fontWeight: '600', letterSpacing: 0.2, color: colors.secondaryLabel, marginLeft: 16, marginBottom: 7 },
  sectionFooter: { ...type.footnote, color: colors.secondaryLabel, marginHorizontal: 16, marginTop: 7, lineHeight: 18 },
  sectionCard: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...softShadow,
  },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginLeft: 58 },

  row: { flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingVertical: 11, paddingHorizontal: 16, gap: 12 },
  rowTitle: { ...type.body, color: colors.label },
  rowSubtitle: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
  rowValue: { ...type.body, color: colors.secondaryLabel, fontVariant: ['tabular-nums'] },

  button: { height: 52, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonText: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },

  segmented: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 10, padding: 2, height: 36 },
  thumb: {
    position: 'absolute',
    top: 2,
    left: 2,
    bottom: 2,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.06)',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
      web: { boxShadow: '0 2px 6px rgba(0,0,0,0.12)' } as object,
      default: { elevation: 2 },
    }),
  },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  segmentText: { fontSize: 13, fontWeight: '500', color: colors.label, letterSpacing: -0.1 },
  segmentTextActive: { fontWeight: '700' },

  fieldInput: { flex: 1, ...type.body, color: colors.label, paddingVertical: 0 },
});
