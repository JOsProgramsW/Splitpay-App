import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Animated, Image, Pressable, StyleProp, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, motion } from '../theme/ios';

// NUEVO: fotos de fondo de la bienvenida, en slides que cambian solas.
// Las fotos vienen de Unsplash (licencia libre de uso) y se cargan por URL desde su servidor de imágenes.
export const SLIDES = [
  {
    foto: '1699730148588-42aabafe9c72',
    titulo: 'La cena, sin sacar la calculadora',
    texto: 'Registra la cuenta y cada quien ve cuánto le toca y si ya pagó.',
  },
  {
    foto: '1582298538104-fe2e74c27f59',
    titulo: 'El depa, al corriente cada mes',
    texto: 'Renta, luz e internet se cobran solos. Nadie tiene que perseguir a nadie.',
  },
  {
    foto: '1761986758241-77549539536a',
    titulo: 'El viaje, claro para todos',
    texto: 'Gasolina, hospedaje y comidas en un solo lugar, repartidos en partes.',
  },
  {
    foto: '1548142667-ead619e5d732',
    titulo: 'El súper, repartido en segundos',
    texto: 'Anota el total y la app hace las cuentas por ti.',
  },
];

const urlFoto = (id: string) => `https://images.unsplash.com/photo-${id}?w=1080&q=75&fit=crop&auto=format`;
const DURACION = 5000; // tiempo que se queda cada foto
const CAMBIO = 900; // fundido entre fotos

// Avanza el índice cada DURACION ms; se reinicia si el usuario toca un indicador
export const useSlideActual = () => {
  const [actual, setActual] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setActual((a) => (a + 1) % SLIDES.length), DURACION);
    return () => clearTimeout(t);
  }, [actual]);
  return [actual, setActual] as const;
};

// Una foto: aparece con fundido y se acerca muy despacio mientras está activa (efecto Ken Burns)
const Foto: React.FC<{ id: string; activa: boolean }> = ({ id, activa }) => {
  const opacidad = useRef(new Animated.Value(activa ? 1 : 0)).current;
  const zoom = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(opacidad, { toValue: activa ? 1 : 0, duration: CAMBIO, easing: motion.easeOut, useNativeDriver: motion.native }).start();
    if (activa) {
      zoom.setValue(1);
      Animated.timing(zoom, { toValue: 1.08, duration: DURACION + CAMBIO, useNativeDriver: motion.native }).start();
    }
  }, [activa]);

  return (
    <Animated.Image
      source={{ uri: urlFoto(id) }}
      style={[StyleSheet.absoluteFill, { opacity: opacidad, transform: [{ scale: zoom }] }]}
      resizeMode="cover"
    />
  );
};

export const HeroSlides: React.FC<{ actual: number; style?: StyleProp<ViewStyle>; fundido?: boolean; children?: React.ReactNode }> = ({
  actual,
  style,
  fundido = true,
  children,
}) => {
  // Descarga las fotos al abrir para que el cambio no muestre huecos
  useEffect(() => {
    SLIDES.forEach((s) => Image.prefetch(urlFoto(s.foto)).catch(() => {}));
  }, []);

  return (
    <View style={[styles.hero, style]}>
      {SLIDES.map((s, i) => (
        <Foto key={s.foto} id={s.foto} activa={i === actual} />
      ))}
      {/* Sombra arriba para que el logo se lea sobre cualquier foto */}
      <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} style={styles.sombraArriba} pointerEvents="none" />
      {/* Fundido natural de la foto hacia el fondo de la pantalla */}
      {fundido ? (
        <LinearGradient
          colors={['rgba(242,242,247,0)', colors.groupedBackground]}
          style={styles.fundidoAbajo}
          pointerEvents="none"
        />
      ) : null}
      {children}
    </View>
  );
};

// Indicadores de página: el activo se alarga (como en las pantallas de bienvenida de iOS)
export const Indicadores: React.FC<{ actual: number; onSelect: (i: number) => void; claro?: boolean }> = ({ actual, onSelect, claro }) => (
  <View style={styles.indicadores}>
    {SLIDES.map((s, i) => (
      <Pressable key={s.foto} onPress={() => onSelect(i)} hitSlop={8} accessibilityLabel={`Foto ${i + 1} de ${SLIDES.length}`}>
        <View
          style={[
            styles.punto,
            { backgroundColor: claro ? 'rgba(255,255,255,0.45)' : 'rgba(60,60,67,0.22)' },
            i === actual && { width: 22, backgroundColor: claro ? '#FFFFFF' : colors.label },
          ]}
        />
      </Pressable>
    ))}
  </View>
);

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', backgroundColor: '#1C1C1E' },
  sombraArriba: { position: 'absolute', top: 0, left: 0, right: 0, height: 140 },
  fundidoAbajo: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' },
  indicadores: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  punto: { width: 7, height: 7, borderRadius: 4 },
});
