import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, type } from '../theme/ios';
import { aISO } from '../utils/fechas';
import { tap } from './IOS';

// NUEVO: selector de fecha estilo iOS (calendario en línea), sin librerías externas.
// Funciona igual en iPhone, Android y navegador. El valor es texto AAAA-MM-DD.

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const desdeISO = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
};

const textoFecha = (iso: string) =>
  desdeISO(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');

// Días a mostrar en la cuadrícula del mes: huecos (null) hasta el primer día y luego 1..fin de mes
export const diasDelMes = (anio: number, mes: number): (number | null)[] => {
  const primero = new Date(anio, mes, 1).getDay(); // 0 = domingo
  const huecos = (primero + 6) % 7; // la semana empieza en lunes
  const total = new Date(anio, mes + 1, 0).getDate();
  return [...Array(huecos).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
};

export const DateField: React.FC<{ label: string; value: string; onChange: (iso: string) => void }> = ({ label, value, onChange }) => {
  const [abierto, setAbierto] = useState(false);
  const elegida = desdeISO(value);
  const [vista, setVista] = useState({ anio: elegida.getFullYear(), mes: elegida.getMonth() });
  const hoy = aISO(new Date());

  const moverMes = (delta: number) => {
    tap();
    const d = new Date(vista.anio, vista.mes + delta, 1);
    setVista({ anio: d.getFullYear(), mes: d.getMonth() });
  };

  const abrirCerrar = () => {
    tap();
    if (!abierto) setVista({ anio: elegida.getFullYear(), mes: elegida.getMonth() });
    setAbierto(!abierto);
  };

  return (
    <View>
      <Pressable onPress={abrirCerrar} style={styles.fila} accessibilityRole="button" accessibilityLabel={`${label}: ${textoFecha(value)}`}>
        <Text style={styles.label}>{label}</Text>
        <View style={[styles.pastilla, abierto && { backgroundColor: colors.blue + '1F' }]}>
          <Text style={[styles.pastillaTexto, abierto && { color: colors.blue }]}>{textoFecha(value)}</Text>
        </View>
      </Pressable>

      {abierto ? (
        <View style={styles.calendario}>
          <View style={styles.cabecera}>
            <Text style={styles.mes}>
              {MESES[vista.mes]} {vista.anio}
            </Text>
            <Pressable onPress={() => moverMes(-1)} hitSlop={10} accessibilityLabel="Mes anterior" style={styles.flecha}>
              <Ionicons name="chevron-back" size={20} color={colors.blue} />
            </Pressable>
            <Pressable onPress={() => moverMes(1)} hitSlop={10} accessibilityLabel="Mes siguiente" style={styles.flecha}>
              <Ionicons name="chevron-forward" size={20} color={colors.blue} />
            </Pressable>
          </View>

          <View style={styles.semana}>
            {DIAS.map((d, i) => (
              <Text key={i} style={styles.diaSemana}>
                {d}
              </Text>
            ))}
          </View>

          <View style={styles.cuadricula}>
            {diasDelMes(vista.anio, vista.mes).map((dia, i) => {
              if (dia === null) return <View key={i} style={styles.celda} />;
              const iso = aISO(new Date(vista.anio, vista.mes, dia));
              const sel = iso === value;
              const esHoy = iso === hoy;
              return (
                <Pressable
                  key={i}
                  style={styles.celda}
                  onPress={() => {
                    tap();
                    onChange(iso);
                    setAbierto(false);
                  }}
                  accessibilityLabel={iso}
                >
                  <View style={[styles.circulo, sel && { backgroundColor: colors.blue }]}>
                    <Text style={[styles.dia, esHoy && { color: colors.blue, fontWeight: '600' }, sel && { color: '#FFFFFF', fontWeight: '600' }]}>
                      {dia}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingVertical: 8, paddingHorizontal: 16 },
  label: { ...type.body, color: colors.label, flex: 1 },
  pastilla: { backgroundColor: colors.tertiaryFill, borderRadius: 8, paddingHorizontal: 11, paddingVertical: 6 },
  pastillaTexto: { ...type.body, color: colors.label, fontVariant: ['tabular-nums'] },
  calendario: { paddingHorizontal: 12, paddingBottom: 12 },
  cabecera: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 8 },
  mes: { ...type.headline, color: colors.label, flex: 1 },
  flecha: { width: 36, height: 32, alignItems: 'center', justifyContent: 'center' },
  semana: { flexDirection: 'row' },
  diaSemana: { flex: 1, textAlign: 'center', fontSize: 13, fontWeight: '600', color: colors.tertiaryLabel, paddingVertical: 4 },
  cuadricula: { flexDirection: 'row', flexWrap: 'wrap' },
  celda: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  circulo: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dia: { fontSize: 19, color: colors.label, fontVariant: ['tabular-nums'] },
});
