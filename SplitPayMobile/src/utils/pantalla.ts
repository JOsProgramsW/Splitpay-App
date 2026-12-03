import { useWindowDimensions } from 'react-native';

// NUEVO (pantallas de PC): en pantallas anchas la app se muestra en una columna centrada
// para que las listas y tarjetas no se estiren de lado a lado.
export const ANCHO_MAX = 760;

// true en PC o tablet (pantalla de 700 px o más)
export const useEsAncho = () => useWindowDimensions().width >= 700;
