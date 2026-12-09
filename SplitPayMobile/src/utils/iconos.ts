// NUEVO: icono de sistema y color para cada gasto según palabras de su concepto (método simple).
// CAMBIO (mig2): muchas más categorías (comida, salud, escuela, mascotas, ropa, celular...), sin importar
// acentos ni mayúsculas, y la palabra debe empezar igual ("gas" ya no confunde a "gasolina").
// Colores solo de la paleta azul (azul, índigo, verde azulado); lo que no se reconoce queda en gris.
import type { TintName } from '../theme/ios';
import type { IconName } from '../components/IOS';

// NUEVO (mig3): cada regla pertenece a una categoría, para el resumen del mes.
export type Categoria =
  | 'Comida' | 'Casa y servicios' | 'Transporte' | 'Viajes' | 'Entretenimiento' | 'Salud'
  | 'Escuela y trabajo' | 'Compras' | 'Mascotas' | 'Regalos' | 'Finanzas' | 'Otros';

export const categorias: Categoria[] = ['Comida', 'Casa y servicios', 'Transporte', 'Viajes', 'Entretenimiento', 'Salud', 'Escuela y trabajo', 'Compras', 'Mascotas', 'Regalos', 'Finanzas', 'Otros'];
const iconosCategoria: Record<Categoria, IconName> = {
  'Comida': 'restaurant', 'Casa y servicios': 'home', 'Transporte': 'car', 'Viajes': 'airplane',
  'Entretenimiento': 'film', 'Salud': 'medkit', 'Escuela y trabajo': 'school', 'Compras': 'bag-handle',
  'Mascotas': 'paw', 'Regalos': 'gift', 'Finanzas': 'wallet', 'Otros': 'receipt',
};

// El orden importa: gana la primera regla que coincida.
const reglas: { palabras: string[]; icon: IconName; tint: TintName; categoria: Categoria }[] = [
  // Casa y servicios
  { palabras: ['renta', 'alquiler', 'depa', 'departamento', 'casa', 'hipoteca', 'predial', 'mantenimiento'], icon: 'home', tint: 'blue', categoria: 'Casa y servicios' },
  { palabras: ['luz', 'cfe', 'electric', 'energia'], icon: 'flash', tint: 'blue', categoria: 'Casa y servicios' },
  { palabras: ['internet', 'wifi', 'telmex', 'izzi', 'totalplay', 'megacable', 'fibra'], icon: 'wifi', tint: 'blue', categoria: 'Casa y servicios' },
  { palabras: ['celular', 'telefono', 'recarga', 'telcel', 'movistar', 'att'], icon: 'phone-portrait', tint: 'blue', categoria: 'Casa y servicios' },
  { palabras: ['agua', 'garrafon'], icon: 'water', tint: 'teal', categoria: 'Casa y servicios' },
  { palabras: ['gasolina', 'gasolinera', 'diesel', 'magna'], icon: 'speedometer', tint: 'blue', categoria: 'Transporte' },
  { palabras: ['gas', 'tanque'], icon: 'flame', tint: 'blue', categoria: 'Casa y servicios' },
  { palabras: ['limpieza', 'detergente', 'jabon', 'escoba', 'basura'], icon: 'sparkles', tint: 'teal', categoria: 'Casa y servicios' },
  { palabras: ['mueble', 'colchon', 'cama', 'sillon'], icon: 'bed', tint: 'blue', categoria: 'Casa y servicios' },
  { palabras: ['plomero', 'reparacion', 'arreglo', 'ferreteria', 'herramienta', 'pintura'], icon: 'hammer', tint: 'blue', categoria: 'Casa y servicios' },

  // Comida
  { palabras: ['super', 'despensa', 'mandado', 'walmart', 'soriana', 'chedraui', 'costco', 'oxxo', 'bodega', 'mercado'], icon: 'cart', tint: 'teal', categoria: 'Comida' },
  { palabras: ['pizza'], icon: 'pizza', tint: 'blue', categoria: 'Comida' },
  { palabras: ['cafe', 'starbucks', 'cafeteria'], icon: 'cafe', tint: 'blue', categoria: 'Comida' },
  { palabras: ['cerveza', 'chela', 'bar', 'antro', 'peda'], icon: 'beer', tint: 'blue', categoria: 'Comida' },
  { palabras: ['vino', 'botella'], icon: 'wine', tint: 'blue', categoria: 'Comida' },
  { palabras: ['helado', 'postre', 'pastel'], icon: 'ice-cream', tint: 'teal', categoria: 'Comida' },
  { palabras: ['hamburguesa', 'tacos', 'rappi', 'didi food', 'uber eats', 'comida rapida', 'pollo'], icon: 'fast-food', tint: 'blue', categoria: 'Comida' },
  { palabras: ['restaurante', 'cena', 'comida', 'desayuno', 'almuerzo', 'sushi', 'mariscos'], icon: 'restaurant', tint: 'blue', categoria: 'Comida' },

  // Transporte y viajes
  { palabras: ['hotel', 'hospedaje', 'airbnb'], icon: 'bed', tint: 'blue', categoria: 'Viajes' },
  { palabras: ['vuelo', 'avion', 'aeropuerto', 'boleto de avion'], icon: 'airplane', tint: 'blue', categoria: 'Viajes' },
  { palabras: ['viaje', 'vacaciones', 'playa', 'tour'], icon: 'globe', tint: 'teal', categoria: 'Viajes' },
  { palabras: ['camion', 'autobus', 'metro', 'tren', 'pasaje'], icon: 'bus', tint: 'blue', categoria: 'Transporte' },
  { palabras: ['uber', 'didi', 'taxi', 'transporte', 'estacionamiento', 'caseta', 'auto', 'carro', 'coche', 'seguro de auto', 'verificacion'], icon: 'car', tint: 'blue', categoria: 'Transporte' },
  { palabras: ['bici', 'bicicleta'], icon: 'bicycle', tint: 'teal', categoria: 'Transporte' },

  // Entretenimiento y suscripciones
  { palabras: ['netflix', 'disney', 'hbo', 'max', 'prime video', 'streaming', 'youtube', 'crunchyroll', 'vix'], icon: 'tv', tint: 'blue', categoria: 'Entretenimiento' },
  { palabras: ['spotify', 'musica', 'apple music', 'concierto'], icon: 'musical-notes', tint: 'teal', categoria: 'Entretenimiento' },
  { palabras: ['cine', 'pelicula', 'cinepolis', 'cinemex'], icon: 'film', tint: 'blue', categoria: 'Entretenimiento' },
  { palabras: ['xbox', 'playstation', 'nintendo', 'videojuego', 'juego', 'steam'], icon: 'game-controller', tint: 'blue', categoria: 'Entretenimiento' },
  { palabras: ['boleto', 'entrada', 'evento', 'fiesta', 'partido'], icon: 'ticket', tint: 'blue', categoria: 'Entretenimiento' },
  { palabras: ['regalo', 'cumpleanos', 'cumple', 'navidad'], icon: 'gift', tint: 'teal', categoria: 'Regalos' },

  // Salud y cuidado personal
  { palabras: ['doctor', 'medico', 'consulta', 'hospital', 'dentista', 'analisis', 'laboratorio'], icon: 'medkit', tint: 'blue', categoria: 'Salud' },
  { palabras: ['farmacia', 'medicina', 'pastillas', 'medicamento'], icon: 'medical', tint: 'teal', categoria: 'Salud' },
  { palabras: ['gym', 'gimnasio', 'smart fit', 'deporte', 'futbol', 'yoga'], icon: 'barbell', tint: 'blue', categoria: 'Salud' },
  { palabras: ['corte', 'peluqueria', 'barberia', 'estetica', 'unas'], icon: 'cut', tint: 'teal', categoria: 'Salud' },

  // Escuela y trabajo
  { palabras: ['colegiatura', 'escuela', 'inscripcion', 'universidad', 'curso', 'clase', 'material'], icon: 'school', tint: 'blue', categoria: 'Escuela y trabajo' },
  { palabras: ['libro', 'libreria', 'cuaderno', 'papeleria', 'copias', 'impresion'], icon: 'book', tint: 'blue', categoria: 'Escuela y trabajo' },
  { palabras: ['computadora', 'laptop', 'tablet', 'audifonos', 'electronica'], icon: 'laptop', tint: 'blue', categoria: 'Escuela y trabajo' },
  { palabras: ['oficina', 'coworking', 'trabajo'], icon: 'briefcase', tint: 'blue', categoria: 'Escuela y trabajo' },

  // Compras y otros
  { palabras: ['ropa', 'zapatos', 'tenis', 'playera', 'pantalon', 'vestido'], icon: 'shirt', tint: 'blue', categoria: 'Compras' },
  { palabras: ['amazon', 'mercado libre', 'shein', 'compra', 'tienda'], icon: 'bag-handle', tint: 'blue', categoria: 'Compras' },
  { palabras: ['perro', 'gato', 'mascota', 'veterinario', 'croquetas'], icon: 'paw', tint: 'teal', categoria: 'Mascotas' },
  { palabras: ['seguro', 'poliza'], icon: 'shield-checkmark', tint: 'blue', categoria: 'Finanzas' },
  { palabras: ['tarjeta', 'banco', 'credito', 'prestamo', 'deuda', 'interes'], icon: 'card', tint: 'blue', categoria: 'Finanzas' },
  { palabras: ['ahorro', 'tanda', 'inversion'], icon: 'wallet', tint: 'teal', categoria: 'Finanzas' },
  { palabras: ['propina', 'efectivo'], icon: 'cash', tint: 'teal', categoria: 'Finanzas' },
];

// Quita acentos y pasa a minúsculas: "Cumpleaños" → "cumpleanos"
const normalizar = (texto: string) =>
  texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ñ/g, 'n');

// Palabras cortas (4 letras o menos) deben ir completas: "bar" no es "barbería", "gas" no es "gasolina".
// Las largas basta con que una palabra empiece igual: "super" → "supermercado", "cumple" → "cumpleaños".
const contiene = (texto: string, palabra: string) =>
  palabra.length <= 4 ? (' ' + texto + ' ').includes(' ' + palabra + ' ') : (' ' + texto).includes(' ' + palabra);

// NUEVO (mig3): categoría, ícono y color de un gasto (el ícono y la categoría siempre coinciden)
export const categoriaDeGasto = (concepto: string, elegida?: string | null): { nombre: Categoria; icon: IconName; tint: TintName } => {
  if (elegida && categorias.includes(elegida as Categoria)) {
    const nombre = elegida as Categoria;
    return { nombre, icon: iconosCategoria[nombre], tint: nombre === 'Otros' ? 'gray' : 'blue' };
  }
  const texto = normalizar(concepto).replace(/[^a-z0-9 ]/g, ' ');
  const regla = reglas.find((r) => r.palabras.some((p) => contiene(texto, p)));
  return regla ? { nombre: regla.categoria, icon: regla.icon, tint: regla.tint } : { nombre: 'Otros', icon: 'receipt', tint: 'gray' };
};

export const iconoDeGasto = (concepto: string, categoria?: string | null): { icon: IconName; tint: TintName } => {
  const { icon, tint } = categoriaDeGasto(concepto, categoria);
  return { icon, tint };
};
