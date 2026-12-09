import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Modal, ScrollView, useWindowDimensions, Animated, Easing } from 'react-native';
import { Button, FadeIn, IconTile, IconName, useReducedMotion } from './IOS';
import { colors, type, raisedShadow, motion } from '../theme/ios';

// NUEVO (mig2): tutorial guiado.
// Oscurece la pantalla, deja "iluminada" una parte real de la app y explica para qué sirve.
// Método simple: se mide dónde está cada parte (measureInWindow) y se dibujan 4 rectángulos oscuros
// alrededor de ella, más una tarjeta con el texto y los botones Saltar / Siguiente.

export type PasoTutorial = {
  ref?: React.RefObject<React.ComponentRef<typeof View> | null>; // la parte de la pantalla que se ilumina
  zona?: () => Caja; // NUEVO (mig3): o una zona fija de la ventana (por ejemplo, la barra de abajo)
  y: () => number; // dónde está dentro de la lista, para desplazarse hasta ella
  icon: IconName;
  titulo: string;
  texto: string;
};

type Caja = { x: number; y: number; w: number; h: number };
const MARGEN = 8; // aire alrededor de lo iluminado
const ANCHO_TARJETA = 380;

export function Tutorial({
  visible,
  pasos,
  scrollRef,
  onTerminar,
}: {
  visible: boolean;
  pasos: PasoTutorial[];
  scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  onTerminar: () => void;
}) {
  const [i, setI] = useState(0);
  const [caja, setCaja] = useState<Caja | null>(null);
  const { width, height } = useWindowDimensions();
  const reducir = useReducedMotion();
  const opacidad = useRef(new Animated.Value(0)).current; // NUEVO: entra y sale con desvanecido
  const [cerrando, setCerrando] = useState(false);

  // CAMBIO: antes se medía a los 400 ms aunque la pantalla siguiera desplazándose, y la luz caía
  // en otra parte. Ahora se mide varias veces hasta que la posición deja de moverse.
  useEffect(() => {
    if (!visible) {
      setI(0);
      setCaja(null);
      setCerrando(false);
      opacidad.setValue(0);
      return;
    }
    const paso = pasos[i];
    setCaja(null);
    scrollRef.current?.scrollTo({ y: Math.max(0, paso.y() - 120), animated: true });
    let vivo = true;
    let anterior: Caja | null = null;
    let iguales = 0;
    let intentos = 0;
    let t: ReturnType<typeof setTimeout>;
    const medir = () => {
      if (!vivo) return;
      if (paso.zona) return setCaja(paso.zona());
      paso.ref?.current?.measureInWindow((x, y, w, h) => {
        if (!vivo) return;
        const ahora = { x, y, w, h };
        const quieto = anterior && Math.abs(anterior.y - y) < 1 && Math.abs(anterior.x - x) < 1;
        iguales = quieto ? iguales + 1 : 0;
        anterior = ahora;
        intentos++;
        if (iguales >= 2 || intentos > 20) setCaja(ahora);
        else t = setTimeout(medir, 80);
      });
    };
    t = setTimeout(medir, 150);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [visible, i]);

  useEffect(() => {
    if (!visible) return;
    Animated.timing(opacidad, { toValue: 1, duration: reducir ? 0 : 220, easing: motion.easeOut, useNativeDriver: motion.native }).start();
  }, [visible]);

  // NUEVO: al saltar o terminar, se desvanece antes de quitarse
  const cerrar = () => {
    if (cerrando) return;
    setCerrando(true);
    Animated.timing(opacidad, { toValue: 0, duration: reducir ? 0 : 240, easing: Easing.in(Easing.quad), useNativeDriver: motion.native }).start(() => onTerminar());
  };

  if (!visible) return null;

  const ultimo = i === pasos.length - 1;
  const paso = pasos[i];
  const anchoTarjeta = Math.min(width - 32, ANCHO_TARJETA);

  // Caja iluminada con su margen
  const c = caja ? { x: caja.x - MARGEN, y: caja.y - MARGEN, w: caja.w + MARGEN * 2, h: caja.h + MARGEN * 2 } : null;
  // La tarjeta va abajo de lo iluminado si cabe; si no, arriba
  const abajo = c ? c.y + c.h + 230 < height : true;
  const izquierda = c ? Math.min(Math.max(16, c.x + c.w / 2 - anchoTarjeta / 2), width - anchoTarjeta - 16) : (width - anchoTarjeta) / 2;

  return (
    <Modal transparent visible animationType="none" onRequestClose={cerrar}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: opacidad }]} pointerEvents={cerrando ? 'none' : 'auto'}>
        {c ? (
          <>
            {/* 4 rectángulos oscuros alrededor de lo iluminado */}
            <View style={[styles.sombra, { left: 0, top: 0, width, height: Math.max(0, c.y) }]} />
            <View style={[styles.sombra, { left: 0, top: c.y + c.h, width, height: Math.max(0, height - c.y - c.h) }]} />
            <View style={[styles.sombra, { left: 0, top: c.y, width: Math.max(0, c.x), height: c.h }]} />
            <View style={[styles.sombra, { left: c.x + c.w, top: c.y, width: Math.max(0, width - c.x - c.w), height: c.h }]} />
            <View pointerEvents="none" style={[styles.aro, { left: c.x, top: c.y, width: c.w, height: c.h }]} />
          </>
        ) : (
          <View style={[styles.sombra, StyleSheet.absoluteFill]} />
        )}

        {c ? (
          <FadeIn
            key={i}
            style={[
              styles.tarjeta,
              raisedShadow,
              { width: anchoTarjeta, left: izquierda },
              abajo ? { top: c.y + c.h + 12 } : { bottom: height - c.y + 12 },
            ]}
          >
            <View style={styles.encabezado}>
              <IconTile icon={paso.icon} tint="blue" size={30} />
              <Text style={styles.contador}>
                Paso {i + 1} de {pasos.length}
              </Text>
            </View>
            <Text style={styles.titulo}>{paso.titulo}</Text>
            <Text style={styles.texto}>{paso.texto}</Text>

            <View style={styles.pie}>
              <View style={styles.puntos}>
                {pasos.map((_, j) => (
                  <View key={j} style={[styles.punto, j === i && styles.puntoActivo]} />
                ))}
              </View>
              {!ultimo ? <Button title="Saltar" variant="plain" size="small" onPress={cerrar} /> : null}
              <Button title={ultimo ? 'Listo' : 'Siguiente'} size="small" onPress={() => (ultimo ? cerrar() : setI(i + 1))} />
            </View>
          </FadeIn>
        ) : null}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sombra: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.55)' },
  aro: { position: 'absolute', borderRadius: 20, borderWidth: 2, borderColor: '#FFFFFF' },
  tarjeta: { position: 'absolute', backgroundColor: colors.card, borderRadius: 18, padding: 16, gap: 6 },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  contador: { ...type.footnote, color: colors.secondaryLabel, fontWeight: '600' },
  titulo: { ...type.headline, color: colors.label },
  texto: { ...type.subhead, color: colors.secondaryLabel, lineHeight: 20 },
  pie: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  puntos: { flex: 1, flexDirection: 'row', gap: 5 },
  punto: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.fill },
  puntoActivo: { width: 16, backgroundColor: colors.blue },
});
