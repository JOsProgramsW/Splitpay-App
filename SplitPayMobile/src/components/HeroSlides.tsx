import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Animated, Easing, Image, Pressable, Platform, StyleProp, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, motion } from '../theme/ios';

// Fotos de fondo de la bienvenida, en slides que cambian solas.
// Las fotos vienen de Unsplash (licencia libre de uso) y se cargan por URL desde su servidor de imágenes.
// CAMBIO (v6): todas llevan el mismo tono azul (duotono) para que se vean como un solo set,
// sin importar si la foto original era oscura, clara o de otro color.
export const SLIDES = [
  {
    foto: '1699730148588-42aabafe9c72',
    ajuste: '&bri=14', // la foto original es muy oscura
    titulo: 'La cena, sin sacar la calculadora',
    texto: 'Registra la cuenta y cada quien ve cuánto le toca y si ya pagó.',
  },
  {
    foto: '1582298538104-fe2e74c27f59',
    ajuste: '&bri=-10', // la foto original es muy clara
    titulo: 'El depa, al corriente cada mes',
    texto: 'Renta, luz e internet con recordatorio cada mes, y se ve quién ya pagó su parte.',
  },
  {
    foto: '1761986758241-77549539536a',
    ajuste: '',
    titulo: 'El viaje, claro para todos',
    texto: 'Gasolina, hospedaje y comidas en un solo lugar, repartidos en partes.',
  },
  {
    foto: '1548142667-ead619e5d732',
    ajuste: '',
    titulo: 'El súper, repartido en segundos',
    texto: 'Anota el total y la app hace las cuentas por ti.',
  },
];

// Duotono: sombras azul marino y luces azul claro (el azul de la app), con un poco más de contraste
const TONO = 'duotone=040D1C,7FB6FF&con=12';
const urlFoto = (s: (typeof SLIDES)[number]) =>
  `https://images.unsplash.com/photo-${s.foto}?w=1080&q=75&fit=crop&auto=format&${TONO}${s.ajuste}`;

export const DURACION = 5000; // tiempo que se queda cada foto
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

// Una foto: aparece con fundido y se acerca muy despacio mientras está activa
const Foto: React.FC<{ slide: (typeof SLIDES)[number]; activa: boolean }> = ({ slide, activa }) => {
  const opacidad = useRef(new Animated.Value(activa ? 1 : 0)).current;
  const zoom = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(opacidad, { toValue: activa ? 1 : 0, duration: CAMBIO, easing: motion.easeOut, useNativeDriver: motion.native }).start();
    if (activa) {
      zoom.setValue(1);
      Animated.timing(zoom, { toValue: 1.06, duration: DURACION + CAMBIO, easing: Easing.linear, useNativeDriver: motion.native }).start();
    }
  }, [activa]);

  return (
    <Animated.Image
      source={{ uri: urlFoto(slide) }}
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
    SLIDES.forEach((s) => Image.prefetch(urlFoto(s)).catch(() => {}));
  }, []);

  return (
    <View style={[styles.hero, style]}>
      {SLIDES.map((s, i) => (
        <Foto key={s.foto} slide={s} activa={i === actual} />
      ))}
      {/* Sombra arriba para que la barra de estado y el logo se lean sobre cualquier foto */}
      <LinearGradient colors={['rgba(4,13,28,0.55)', 'rgba(4,13,28,0)']} style={styles.sombraArriba} pointerEvents="none" />
      {/* Fundido natural de la foto hacia el fondo de la pantalla */}
      {fundido ? (
        <LinearGradient
          colors={['rgba(242,242,247,0)', 'rgba(242,242,247,0.82)', colors.groupedBackground]}
          locations={[0, 0.62, 1]}
          style={styles.fundidoAbajo}
          pointerEvents="none"
        />
      ) : null}
      {children}
    </View>
  );
};

// Control de página como el de iOS: puntos en una cápsula translúcida; el activo se alarga
// y se va llenando mientras la foto está en pantalla (avisa que cambia sola).
export const Indicadores: React.FC<{ actual: number; onSelect: (i: number) => void }> = ({ actual, onSelect }) => {
  const progreso = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progreso.setValue(0);
    const a = Animated.timing(progreso, { toValue: 1, duration: DURACION, easing: Easing.linear, useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [actual]);

  return (
    <View style={[styles.capsula, Platform.OS === 'web' ? ({ backdropFilter: 'blur(20px)' } as object) : null]}>
      {SLIDES.map((s, i) => {
        const activo = i === actual;
        return (
          <Pressable
            key={s.foto}
            onPress={() => onSelect(i)}
            hitSlop={{ top: 14, bottom: 14, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={`Foto ${i + 1} de ${SLIDES.length}`}
          >
            <View style={[styles.punto, activo && styles.puntoActivo]}>
              {activo ? (
                <Animated.View
                  style={[styles.relleno, { width: progreso.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
                />
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', backgroundColor: '#040D1C' },
  sombraArriba: { position: 'absolute', top: 0, left: 0, right: 0, height: 150 },
  fundidoAbajo: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '36%' },

  capsula: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 28,
    paddingHorizontal: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  punto: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: 'rgba(255,255,255,0.42)', overflow: 'hidden' },
  puntoActivo: { width: 20 },
  relleno: { height: '100%', backgroundColor: '#FFFFFF', borderRadius: 3.5 },
});
