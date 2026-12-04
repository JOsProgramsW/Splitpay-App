import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, formatMoney, type } from '../theme/ios';
import { useContador } from './IOS';

// NUEVO (mig3): anillo del presupuesto del mes (como los anillos de Actividad del iPhone, pero en azul).
// Azul hasta 79 %, naranja de 80 % a 100 % y rojo si ya te pasaste (colores de estado).

export const colorDePresupuesto = (porcentaje: number) =>
  porcentaje > 100 ? colors.red : porcentaje >= 80 ? colors.orange : colors.blue;

export const AnilloPresupuesto: React.FC<{ gastado: number; presupuesto: number; tamano?: number; grosor?: number }> = ({
  gastado,
  presupuesto,
  tamano = 180,
  grosor = 14,
}) => {
  // Hacia abajo, para que el número y el color cambien justo cuando salta el aviso (79.8 % se ve como 79 %)
  const exacto = presupuesto > 0 ? (gastado / presupuesto) * 100 : 0;
  const porcentaje = Math.floor(exacto);
  const porcentajeVisible = Math.round(useContador(porcentaje)); // NUEVO (mig3): el número sube al aparecer
  if (presupuesto <= 0) return null; // sin presupuesto no hay nada que dibujar (y no se divide entre cero)
  const radio = (tamano - grosor) / 2;
  const perimetro = 2 * Math.PI * radio;
  const avance = Math.min(1, gastado / presupuesto);
  const color = colorDePresupuesto(exacto);

  return (
    <View style={{ width: tamano, height: tamano }} accessibilityLabel={`Llevas ${porcentaje} por ciento del presupuesto`}>
      <Svg width={tamano} height={tamano}>
        <Circle cx={tamano / 2} cy={tamano / 2} r={radio} stroke={colors.fill} strokeWidth={grosor} fill="none" />
        <Circle
          cx={tamano / 2}
          cy={tamano / 2}
          r={radio}
          stroke={color}
          strokeWidth={grosor}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${perimetro} ${perimetro}`}
          strokeDashoffset={perimetro * (1 - avance)}
          // empieza arriba, como las manecillas del reloj
          transform={`rotate(-90 ${tamano / 2} ${tamano / 2})`}
        />
      </Svg>
      <View style={styles.centro} pointerEvents="none">
        <Text style={[styles.porcentaje, { color }]}>{porcentajeVisible} %</Text>
        <Text style={styles.de}>de {formatMoney(presupuesto)}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  centro: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  porcentaje: { fontSize: 34, fontWeight: '800', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  de: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
});
