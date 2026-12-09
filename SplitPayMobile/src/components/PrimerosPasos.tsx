import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GrupoResumen } from '../types/gastos';
import { FadeIn, Pressy, Progress, useReducedMotion } from './IOS';
import { colors, softShadow, type } from '../theme/ios';
import { plantillaDe } from '../utils/plantillas'; // NUEVO (mig4)
import { storage } from '../utils/storage';

// NUEVO (mig3): "Primeros pasos" en Inicio. Cuatro cosas que hacen útil la app; cada una se palomea
// sola cuando ya se hizo y se puede tocar para ir a hacerla. Se puede ocultar y desaparece al completarse.

export type PasoId = 'gasto' | 'presupuesto' | 'periodico' | 'invitar' | 'resumen';

export const PrimerosPasos: React.FC<{
  resumen: GrupoResumen | null;
  totalGastos: number;
  totalRecurrentes: number;
  esPersonal: boolean;
  uso?: string | null; // NUEVO (mig4): la plantilla cambia el paso de pagos fijos
  usuarioId: number;
  onIr: (paso: PasoId) => void;
}> = ({ resumen, totalGastos, totalRecurrentes, esPersonal, uso, usuarioId, onIr }) => {
  const claveOculto = `primeros_pasos_ocultos_${usuarioId}`;
  const [oculto, setOculto] = useState<boolean | null>(null); // null = todavía no se sabe
  const [resumenVisto, setResumenVisto] = useState(false);
  // NUEVO: al tocar Ocultar, la tarjeta se desvanece, se encoge y el resto sube suave
  const reducir = useReducedMotion();
  const salida = useRef(new Animated.Value(1)).current;
  const [alto, setAlto] = useState<number | null>(null);
  const [saliendo, setSaliendo] = useState(false);

  // Se vuelve a leer cada vez que Inicio recarga (por ejemplo, al regresar de Resumen)
  useEffect(() => {
    storage.get(claveOculto).then((v) => setOculto(v === '1'));
    storage.get(`resumen_visto_${usuarioId}`).then((v) => setResumenVisto(v === '1'));
  }, [resumen, usuarioId]);

  const pasos: { id: PasoId; titulo: string; hecho: boolean }[] = [
    { id: 'gasto', titulo: 'Anota tu primer gasto', hecho: totalGastos > 0 },
    ...(esPersonal ? [{ id: 'presupuesto' as PasoId, titulo: 'Define el presupuesto del mes', hecho: !!resumen?.presupuestoMensual }] : []),
    // CAMBIO (mig4): en un viaje, evento o salidas no hay pagos fijos; con roomies se pide la renta
    ...(() => {
      const paso = esPersonal ? undefined : plantillaDe(uso)?.paso;
      if (paso === null) return [];
      return [{ id: 'periodico' as PasoId, titulo: paso ?? 'Agrega un pago fijo, como la renta', hecho: totalRecurrentes > 0 }];
    })(),
    esPersonal
      ? { id: 'resumen', titulo: 'Revisa tu resumen del mes', hecho: resumenVisto }
      : { id: 'invitar', titulo: 'Invita a alguien al grupo', hecho: (resumen?.totalMiembros ?? 0) > 1 },
  ];
  const hechos = pasos.filter((p) => p.hecho).length;
  const completo = hechos === pasos.length;

  // Al completar todo se festeja una vez y ya no vuelve a salir
  useEffect(() => {
    if (resumen && completo && oculto === false) storage.set(claveOculto, '1');
  }, [completo, oculto, resumen]);

  if (!resumen || oculto !== false) return null;

  const ocultar = () => {
    if (saliendo) return;
    setSaliendo(true);
    storage.set(claveOculto, '1');
    Animated.timing(salida, { toValue: 0, duration: reducir ? 0 : 320, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(() =>
      setOculto(true),
    );
  };

  if (completo) {
    return (
      <FadeIn style={[styles.tarjeta, styles.listo, softShadow]}>
        <Ionicons name="checkmark-circle" size={28} color={colors.green} />
        <View style={{ flex: 1 }}>
          <Text style={styles.titulo}>¡Listo!</Text>
          <Text style={styles.sub}>Ya tienes todo para sacarle provecho a SplitPay.</Text>
        </View>
      </FadeIn>
    );
  }

  const envoltura = saliendo && alto
    ? {
        opacity: salida,
        height: salida.interpolate({ inputRange: [0, 1], outputRange: [0, alto] }),
        transform: [{ scale: salida.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
        overflow: 'hidden' as const,
      }
    : null;

  return (
    <Animated.View style={envoltura} onLayout={(e) => !saliendo && setAlto(e.nativeEvent.layout.height)} pointerEvents={saliendo ? 'none' : 'auto'}>
    <FadeIn index={2} style={[styles.tarjeta, softShadow]}>
      <View style={styles.encabezado}>
        <View style={{ flex: 1 }}>
          <Text style={styles.titulo}>Primeros pasos</Text>
          <Text style={styles.sub}>
            {hechos} de {pasos.length} listos
          </Text>
        </View>
        <Pressy onPress={ocultar} accessibilityLabel="Ocultar primeros pasos">
          <Text style={styles.ocultar}>Ocultar</Text>
        </Pressy>
      </View>
      <Progress value={hechos / pasos.length} />
      <View style={{ marginTop: 6 }}>
        {pasos.map((p) => (
          <Pressy
            key={p.id}
            onPress={p.hecho ? undefined : () => onIr(p.id)}
            disabled={p.hecho}
            escala={0.985}
            accessibilityLabel={p.hecho ? `${p.titulo}, hecho` : p.titulo}
          >
            <View style={styles.paso}>
              <Ionicons
                name={p.hecho ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={p.hecho ? colors.blue : colors.tertiaryLabel}
              />
              <Text style={[styles.pasoTexto, p.hecho && styles.pasoHecho]}>{p.titulo}</Text>
              {!p.hecho ? <Ionicons name="chevron-forward" size={17} color={colors.tertiaryLabel} /> : null}
            </View>
          </Pressy>
        ))}
      </View>
    </FadeIn>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  tarjeta: {
    marginHorizontal: 16,
    marginBottom: 22,
    padding: 16,
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  listo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  titulo: { ...type.headline, color: colors.label },
  sub: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
  ocultar: { ...type.subhead, color: colors.blue, fontWeight: '600', paddingVertical: 2, paddingLeft: 12 },
  paso: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  pasoTexto: { ...type.body, color: colors.label, flex: 1 },
  pasoHecho: { color: colors.secondaryLabel, textDecorationLine: 'line-through' },
});
