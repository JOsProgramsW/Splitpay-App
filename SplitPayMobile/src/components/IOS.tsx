// NUEVO: Componentes reutilizables con estética iOS.
// - Section: lista "inset grouped" (encabezado gris en mayúsculas + tarjeta blanca redondeada)
// - Row: celda de lista con título, subtítulo, valor y chevron ›
// - Button: botón relleno (azul) o "plain" (solo texto)
// - Segmented: control segmentado tipo UISegmentedControl
// - Field: campo de texto dentro de una celda (etiqueta a la izquierda, valor a la derecha)
import React from 'react';
import { View, Text, Pressable, StyleSheet, ViewStyle, ActivityIndicator, TextInput, TextInputProps } from 'react-native';
import { colors, radius, spacing, type } from '../theme/ios';

export const Section: React.FC<{
  title?: string;
  footer?: string;
  children: React.ReactNode;
  style?: ViewStyle;
}> = ({ title, footer, children, style }) => {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.section, style]}>
      {title ? <Text style={styles.sectionTitle}>{title.toUpperCase()}</Text> : null}
      <View style={styles.sectionCard}>
        {items.map((child, i) => (
          <View key={i}>
            {child}
            {i < items.length - 1 ? <View style={styles.separator} /> : null}
          </View>
        ))}
      </View>
      {footer ? <Text style={styles.sectionFooter}>{footer}</Text> : null}
    </View>
  );
};

export const Row: React.FC<{
  title: string;
  subtitle?: string;
  value?: string;
  valueColor?: string;
  icon?: string;
  iconBg?: string;
  onPress?: () => void;
  chevron?: boolean;
  right?: React.ReactNode;
  destructive?: boolean;
}> = ({ title, subtitle, value, valueColor, icon, iconBg, onPress, chevron, right, destructive }) => (
  <Pressable
    onPress={onPress}
    disabled={!onPress}
    style={({ pressed }) => [styles.row, pressed && onPress ? { backgroundColor: colors.fill } : null]}
  >
    {icon ? (
      <View style={[styles.rowIcon, { backgroundColor: iconBg ?? colors.blue }]}>
        <Text style={styles.rowIconText}>{icon}</Text>
      </View>
    ) : null}
    <View style={{ flex: 1 }}>
      <Text style={[styles.rowTitle, destructive && { color: colors.red }]} numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.rowSubtitle} numberOfLines={2}>{subtitle}</Text> : null}
    </View>
    {value ? <Text style={[styles.rowValue, valueColor ? { color: valueColor } : null]}>{value}</Text> : null}
    {right}
    {chevron ?? !!onPress ? <Text style={styles.chevron}>›</Text> : null}
  </Pressable>
);

export const Button: React.FC<{
  title: string;
  onPress: () => void;
  variant?: 'filled' | 'tinted' | 'plain' | 'destructive';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}> = ({ title, onPress, variant = 'filled', loading, disabled, style }) => {
  const bg =
    variant === 'filled' ? colors.blue :
    variant === 'tinted' ? '#E5F0FF' :
    variant === 'destructive' ? '#FFE5E3' : 'transparent';
  const fg =
    variant === 'filled' ? '#FFFFFF' :
    variant === 'destructive' ? colors.red : colors.blue;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: pressed || disabled ? 0.6 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
};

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
  return (
    <View style={styles.segmented}>
      {options.map((opt) => {
        const active = opt === value;
        return (
          <Pressable key={opt} onPress={() => onChange(opt)} style={[styles.segment, active && styles.segmentActive]}>
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{labels?.[opt] ?? opt}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const Field: React.FC<TextInputProps & { label: string }> = ({ label, style, ...props }) => (
  <View style={styles.row}>
    <Text style={[styles.rowTitle, { width: 110 }]}>{label}</Text>
    <TextInput
      placeholderTextColor={colors.tertiaryLabel}
      style={[styles.fieldInput, props.multiline ? { minHeight: 60, textAlignVertical: 'top' } : null, style]}
      {...props}
    />
  </View>
);

const styles = StyleSheet.create({
  fieldInput: { flex: 1, ...type.body, color: colors.label, paddingVertical: 0 },
  section: { marginHorizontal: spacing.screen, marginBottom: 24 },
  sectionTitle: { ...type.footnote, color: colors.secondaryLabel, marginLeft: 16, marginBottom: 6 },
  sectionFooter: { ...type.footnote, color: colors.secondaryLabel, marginHorizontal: 16, marginTop: 6 },
  sectionCard: { backgroundColor: colors.card, borderRadius: radius.card, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginLeft: 16 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingVertical: 11, paddingHorizontal: 16, gap: 12 },
  rowIcon: { width: 29, height: 29, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  rowIconText: { fontSize: 16, color: '#FFFFFF' },
  rowTitle: { ...type.body, color: colors.label },
  rowSubtitle: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
  rowValue: { ...type.body, color: colors.secondaryLabel },
  chevron: { fontSize: 22, color: colors.tertiaryLabel, marginLeft: 2, marginTop: -2 },
  button: { height: 50, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonText: { ...type.headline },
  segmented: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 9, padding: 2 },
  segment: { flex: 1, paddingVertical: 6, alignItems: 'center', borderRadius: 7 },
  segmentActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  segmentText: { ...type.footnote, fontWeight: '500', color: colors.label },
  segmentTextActive: { fontWeight: '600' },
});
