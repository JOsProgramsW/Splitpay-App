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
// - Button:     estilos Filled / Tinted / Gray / Plain / Destructive en tamaños large / medium / small
//               (medidas del kit "SplitPay — UI iOS" en Figma); se encoge y atenúa al presionar
// - Segmented:  control segmentado con indicador que se desliza
// - Field:      campo de texto dentro de una celda
// - Chip:       etiqueta de color
// - Progress:   barra de progreso animada
// - Esqueleto:  bloque gris que "respira" mientras carga (en vez de una pantalla vacía con un spinner)
// - AvataresJuntos: avatares encimados (quiénes participan)
// - vibrar / useContador / ExitoCheck (NUEVO mig3): vibración de éxito o aviso, números que cuentan
//   al aparecer y palomita animada al guardar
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
import { useAsegurarVisible } from './Teclado';
import { colors, tints, TintName, sheen, radius, spacing, type, motion, raisedShadow, softShadow, iniciales, tintePorTexto } from '../theme/ios';

/** Nombre de un icono de sistema (Ionicons, estilo iOS). */
export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Capa de brillo natural (blanco tenue arriba → transparente). */
export const Brillo = () => <LinearGradient colors={sheen} style={StyleSheet.absoluteFill} pointerEvents="none" />;

// ---------- utilidades ----------

/** Vibración ligera al tocar (solo en teléfono). */
export const tap = (fuerte = false) => {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(fuerte ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

/** Respeta "Reducir movimiento" de Accesibilidad. */
export function useReducedMotion() {
  const [reducir, setReducir] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReducir).catch(() => {});
  }, []);
  return reducir;
}

// ---------- NUEVO (mig3): que la app se sienta viva ----------

/** Vibración de resultado: "exito" al guardar, pagar o aprobar; "aviso" al rechazar o borrar. */
export const vibrar = (tipo: 'exito' | 'aviso') => {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(
    tipo === 'exito' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning
  ).catch(() => {});
};

/**
 * Número que sube de 0 a su valor la primera vez que aparece (como un contador).
 * Después cambia directo. Con "Reducir movimiento" no se anima.
 */
export function useContador(valor: number, ms = 600) {
  const reducir = useReducedMotion();
  const [mostrado, setMostrado] = useState(0);
  const yaConto = useRef(false);
  useEffect(() => {
    if (yaConto.current || reducir || valor === 0) {
      setMostrado(valor);
      return;
    }
    yaConto.current = true;
    const inicio = Date.now();
    let id: ReturnType<typeof requestAnimationFrame>;
    const paso = () => {
      const t = Math.min(1, (Date.now() - inicio) / ms);
      const suave = 1 - Math.pow(1 - t, 3); // empieza rápido y frena al final
      setMostrado(valor * suave);
      if (t < 1) id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [valor, reducir]);
  return mostrado;
}

/** Palomita azul que aparece al guardar: crece, se queda un momento y se desvanece; luego llama onFin. */
export const ExitoCheck: React.FC<{ visible: boolean; texto?: string; onFin: () => void }> = ({ visible, texto, onFin }) => {
  const reducir = useReducedMotion();
  const escala = useRef(new Animated.Value(0.6)).current;
  const opacidad = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) return;
    const espera = texto ? 900 : 350; // con texto se deja leer un poco más
    if (reducir) {
      opacidad.setValue(1);
      escala.setValue(1);
      const t = setTimeout(onFin, espera);
      return () => clearTimeout(t);
    }
    Animated.sequence([
      Animated.parallel([
        Animated.spring(escala, { toValue: 1, friction: 6, tension: 140, useNativeDriver: motion.native }),
        Animated.timing(opacidad, { toValue: 1, duration: 160, useNativeDriver: motion.native }),
      ]),
      Animated.delay(espera),
      Animated.timing(opacidad, { toValue: 0, duration: 200, useNativeDriver: motion.native }),
    ]).start(() => onFin());
  }, [visible]);
  if (!visible) return null;
  return (
    <View style={styles.exitoFondo} pointerEvents="auto">
      <Animated.View style={[styles.exitoCaja, raisedShadow, { opacity: opacidad, transform: [{ scale: escala }] }]}>
        <Ionicons name="checkmark-circle" size={64} color={colors.blue} />
        {texto ? <Text style={styles.exitoTexto}>{texto}</Text> : null}
      </Animated.View>
    </View>
  );
};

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
  /** Además de encoger, baja la opacidad a 70 % al presionar (botones). */
  atenuar?: boolean;
  hitSlop?: number; // NUEVO (mig4): agranda la zona de toque sin cambiar el tamaño visible
  ocupado?: boolean; // NUEVO (mig4): el lector de pantalla dice que está cargando
}> = ({ onPress, onLongPress, disabled, style, children, escala = 0.97, haptic = true, accessibilityLabel, atenuar, hitSlop, ocupado }) => {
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
      accessibilityState={{ disabled: !!disabled, busy: !!ocupado }}
      hitSlop={hitSlop}
      onPressIn={() => animar(escala, motion.pressIn)}
      onPressOut={() => animar(1, motion.pressOut)}
    >
      <Animated.View
        style={[
          style,
          { transform: [{ scale: s }] },
          // CAMBIO (mig4): desactivado no se anima, así se ve tenue (antes esta opacidad lo tapaba)
          atenuar && !disabled ? { opacity: s.interpolate({ inputRange: [escala, 1], outputRange: [0.7, 1], extrapolate: 'clamp' }) } : null,
        ]}
      >
        {children}
      </Animated.View>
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
  <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.225, backgroundColor: tints[tint] }]}>
    <Brillo />
    <Ionicons name={icon} size={size * 0.62} color="#FFFFFF" />
  </View>
);

export const Avatar: React.FC<{ nombre: string; size?: number; tint?: TintName }> = ({ nombre, size = 40, tint }) => (
  <View style={[styles.tile, { width: size, height: size, borderRadius: size / 2, backgroundColor: tints[tint ?? tintePorTexto(nombre)] }]}>
    <Brillo />
    <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: size * 0.38, letterSpacing: -0.3 }}>{iniciales(nombre)}</Text>
  </View>
);

export const Chip: React.FC<{ text: string; color?: string; solid?: boolean; icon?: IconName }> = ({ text, color = colors.blue, solid, icon }) => (
  <View style={[styles.chip, { backgroundColor: solid ? color : color + '26' }]}>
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

// ---------- Esqueleto / AvataresJuntos (NUEVO mig2) ----------

export const Esqueleto: React.FC<{ ancho?: number | `${number}%`; alto?: number; redondeo?: number; style?: StyleProp<ViewStyle> }> = ({
  ancho = '100%',
  alto = 16,
  redondeo = 8,
  style,
}) => {
  const v = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const ciclo = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 700, easing: motion.easeOut, useNativeDriver: motion.native }),
        Animated.timing(v, { toValue: 0.45, duration: 700, easing: motion.easeOut, useNativeDriver: motion.native }),
      ])
    );
    ciclo.start();
    return () => ciclo.stop();
  }, []);
  return <Animated.View style={[{ width: ancho, height: alto, borderRadius: redondeo, backgroundColor: colors.fill, opacity: v }, style]} />;
};

export const AvataresJuntos: React.FC<{ nombres: string[]; size?: number; max?: number }> = ({ nombres, size = 26, max = 5 }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
    {nombres.slice(0, max).map((n, i) => (
      <View key={n + i} style={{ marginLeft: i === 0 ? 0 : -size * 0.3, borderRadius: size, borderWidth: 2, borderColor: colors.card }}>
        <Avatar nombre={n} size={size} />
      </View>
    ))}
    {nombres.length > max ? (
      <View style={[styles.tile, { marginLeft: -size * 0.3, width: size + 4, height: size + 4, borderRadius: size, backgroundColor: colors.fill, borderWidth: 2, borderColor: colors.card }]}>
        <Text style={{ fontSize: size * 0.36, fontWeight: '700', color: colors.secondaryLabel }}>+{nombres.length - max}</Text>
      </View>
    ) : null}
  </View>
);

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
      {title ? (
        <Text style={styles.sectionTitle} accessibilityRole="header" accessibilityLabel={title}>
          {title.toUpperCase()}
        </Text>
      ) : null}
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
  hint?: string; // NUEVO (mig4): qué pasa al tocarla, para lectores de pantalla
  marcada?: boolean; // NUEVO (mig4): la fila es una casilla; el lector dice si está marcada
}> = ({ title, subtitle, value, valueColor, icon, tint, left, onPress, onLongPress, chevron, right, destructive, hint, marcada }) => (
  <Pressable
    // NUEVO (mig4): el lector de pantalla lee la fila completa y sabe si se puede tocar
    accessibilityRole={marcada !== undefined ? 'checkbox' : onPress || onLongPress ? 'button' : undefined}
    accessibilityState={marcada !== undefined ? { checked: marcada } : undefined}
    accessibilityLabel={[title, subtitle, value].filter(Boolean).join(', ')}
    accessibilityHint={hint}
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

export type ButtonVariant = 'filled' | 'tinted' | 'gray' | 'plain' | 'destructive';
export type ButtonSize = 'large' | 'medium' | 'small';

// Medidas tomadas del componente "Button" del kit de Figma (SplitPay — UI iOS)
const tamanos: Record<ButtonSize, { h: number; px: number; r: number; font: number }> = {
  large: { h: 50, px: 20, r: radius.button, font: 17 },
  medium: { h: 36, px: 14, r: 10, font: 15 },
  small: { h: 28, px: 12, r: 14, font: 13 }, // cápsula
};

export const Button: React.FC<{
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  color?: string;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ title, onPress, variant = 'filled', size = 'large', icon, color = colors.blue, loading, disabled, style }) => {
  const t = tamanos[size];
  const tono = variant === 'destructive' ? colors.red : color;
  const fg = variant === 'filled' ? '#FFFFFF' : tono;
  const bg =
    variant === 'filled' ? tono : variant === 'tinted' || variant === 'destructive' ? tono + '26' : variant === 'gray' ? colors.tertiaryFill : 'transparent';

  return (
    <Pressy
      onPress={onPress}
      disabled={disabled || loading}
      atenuar
      ocupado={loading}
      accessibilityLabel={title}
      // NUEVO (mig4): los botones chicos y medianos se tocan como si midieran 44 pt
      hitSlop={(44 - t.h) / 2 > 0 ? (44 - t.h) / 2 : undefined}
      style={[
        variant === 'filled' ? raisedShadow : null,
        { borderRadius: t.r, alignSelf: size === 'large' ? 'stretch' : 'flex-start', opacity: disabled ? 0.35 : 1 },
        style,
      ]}
    >
      <View style={[styles.button, { height: t.h, paddingHorizontal: t.px, borderRadius: t.r, backgroundColor: bg }]}>
        {variant === 'filled' ? <Brillo /> : null}
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <>
            {icon ? <Ionicons name={icon} size={t.font + 1} color={fg} /> : null}
            <Text style={[styles.buttonText, { color: fg, fontSize: t.font }]}>{title}</Text>
          </>
        )}
      </View>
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
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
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
  const campo = useRef<React.ComponentRef<typeof TextInput>>(null);
  const asegurarVisible = useAsegurarVisible(); // NUEVO (mig3): que el teclado no lo tape
  return (
    <View style={styles.row}>
      <Text style={[styles.rowTitle, { width: 104 }, foco && { color: colors.blue, fontWeight: '600' }]}>{label}</Text>
      <TextInput
        ref={campo}
        accessibilityLabel={label} // NUEVO (mig4): el lector dice qué campo es
        placeholderTextColor={colors.tertiaryLabel}
        selectionColor={colors.blue}
        onFocus={(e) => {
          setFoco(true);
          asegurarVisible(campo.current);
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
  // NUEVO (mig3): palomita de éxito
  exitoFondo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.08)' },
  exitoCaja: { alignItems: 'center', gap: 10, paddingVertical: 24, paddingHorizontal: 28, maxWidth: 280, borderRadius: 22, backgroundColor: colors.card },
  exitoTexto: { ...type.subhead, color: colors.label, textAlign: 'center' },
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

  button: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  buttonText: { fontWeight: '600', letterSpacing: -0.4 },

  segmented: { flexDirection: 'row', backgroundColor: colors.tertiaryFill, borderRadius: 9, padding: 2, height: 32 },
  thumb: {
    position: 'absolute',
    top: 2,
    left: 2,
    bottom: 2,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.04)',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
      web: { boxShadow: '0 3px 8px rgba(0,0,0,0.12), 0 3px 1px rgba(0,0,0,0.04)' } as object,
      default: { elevation: 2 },
    }),
  },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  segmentText: { fontSize: 13, fontWeight: '400', color: colors.label, letterSpacing: -0.1 },
  segmentTextActive: { fontWeight: '600' },

  fieldInput: { flex: 1, ...type.body, color: colors.label, paddingVertical: 0 },
});
