// NUEVO: icono de sistema y color para cada gasto según palabras de su concepto (método simple).
// CAMBIO (mig2): muchas más categorías (comida, salud, escuela, mascotas, ropa, celular...), sin importar
// acentos ni mayúsculas, y la palabra debe empezar igual ("gas" ya no confunde a "gasolina").
// Colores solo de la paleta azul (azul, índigo, verde azulado); lo que no se reconoce queda en gris.
import { TintName } from '../theme/ios';
import { IconName } from '../components/IOS';

// El orden importa: gana la primera regla que coincida.
const reglas: { palabras: string[]; icon: IconName; tint: TintName }[] = [
  // Casa y servicios
  { palabras: ['renta', 'alquiler', 'depa', 'departamento', 'casa', 'hipoteca', 'predial', 'mantenimiento'], icon: 'home', tint: 'indigo' },
  { palabras: ['luz', 'cfe', 'electric', 'energia'], icon: 'flash', tint: 'blue' },
  { palabras: ['internet', 'wifi', 'telmex', 'izzi', 'totalplay', 'megacable', 'fibra'], icon: 'wifi', tint: 'blue' },
  { palabras: ['celular', 'telefono', 'recarga', 'telcel', 'movistar', 'att'], icon: 'phone-portrait', tint: 'indigo' },
  { palabras: ['agua', 'garrafon'], icon: 'water', tint: 'teal' },
  { palabras: ['gasolina', 'gasolinera', 'diesel', 'magna'], icon: 'speedometer', tint: 'indigo' },
  { palabras: ['gas', 'tanque'], icon: 'flame', tint: 'indigo' },
  { palabras: ['limpieza', 'detergente', 'jabon', 'escoba', 'basura'], icon: 'sparkles', tint: 'teal' },
  { palabras: ['mueble', 'colchon', 'cama', 'sillon'], icon: 'bed', tint: 'indigo' },
  { palabras: ['plomero', 'reparacion', 'arreglo', 'ferreteria', 'herramienta', 'pintura'], icon: 'hammer', tint: 'blue' },

  // Comida
  { palabras: ['super', 'despensa', 'mandado', 'walmart', 'soriana', 'chedraui', 'costco', 'oxxo', 'bodega', 'mercado'], icon: 'cart', tint: 'teal' },
  { palabras: ['pizza'], icon: 'pizza', tint: 'blue' },
  { palabras: ['cafe', 'starbucks', 'cafeteria'], icon: 'cafe', tint: 'indigo' },
  { palabras: ['cerveza', 'chela', 'bar', 'antro', 'peda'], icon: 'beer', tint: 'blue' },
  { palabras: ['vino', 'botella'], icon: 'wine', tint: 'indigo' },
  { palabras: ['helado', 'postre', 'pastel'], icon: 'ice-cream', tint: 'teal' },
  { palabras: ['hamburguesa', 'tacos', 'rappi', 'didi food', 'uber eats', 'comida rapida', 'pollo'], icon: 'fast-food', tint: 'blue' },
  { palabras: ['restaurante', 'cena', 'comida', 'desayuno', 'almuerzo', 'sushi', 'mariscos'], icon: 'restaurant', tint: 'blue' },

  // Transporte y viajes
  { palabras: ['hotel', 'hospedaje', 'airbnb'], icon: 'bed', tint: 'blue' },
  { palabras: ['vuelo', 'avion', 'aeropuerto', 'boleto de avion'], icon: 'airplane', tint: 'blue' },
  { palabras: ['viaje', 'vacaciones', 'playa', 'tour'], icon: 'globe', tint: 'teal' },
  { palabras: ['camion', 'autobus', 'metro', 'tren', 'pasaje'], icon: 'bus', tint: 'indigo' },
  { palabras: ['uber', 'didi', 'taxi', 'transporte', 'estacionamiento', 'caseta', 'auto', 'carro', 'coche', 'seguro de auto', 'verificacion'], icon: 'car', tint: 'indigo' },
  { palabras: ['bici', 'bicicleta'], icon: 'bicycle', tint: 'teal' },

  // Entretenimiento y suscripciones
  { palabras: ['netflix', 'disney', 'hbo', 'max', 'prime video', 'streaming', 'youtube', 'crunchyroll', 'vix'], icon: 'tv', tint: 'indigo' },
  { palabras: ['spotify', 'musica', 'apple music', 'concierto'], icon: 'musical-notes', tint: 'teal' },
  { palabras: ['cine', 'pelicula', 'cinepolis', 'cinemex'], icon: 'film', tint: 'indigo' },
  { palabras: ['xbox', 'playstation', 'nintendo', 'videojuego', 'juego', 'steam'], icon: 'game-controller', tint: 'blue' },
  { palabras: ['boleto', 'entrada', 'evento', 'fiesta', 'partido'], icon: 'ticket', tint: 'blue' },
  { palabras: ['regalo', 'cumpleanos', 'cumple', 'navidad'], icon: 'gift', tint: 'teal' },

  // Salud y cuidado personal
  { palabras: ['doctor', 'medico', 'consulta', 'hospital', 'dentista', 'analisis', 'laboratorio'], icon: 'medkit', tint: 'blue' },
  { palabras: ['farmacia', 'medicina', 'pastillas', 'medicamento'], icon: 'medical', tint: 'teal' },
  { palabras: ['gym', 'gimnasio', 'smart fit', 'deporte', 'futbol', 'yoga'], icon: 'barbell', tint: 'indigo' },
  { palabras: ['corte', 'peluqueria', 'barberia', 'estetica', 'unas'], icon: 'cut', tint: 'teal' },

  // Escuela y trabajo
  { palabras: ['colegiatura', 'escuela', 'inscripcion', 'universidad', 'curso', 'clase', 'material'], icon: 'school', tint: 'blue' },
  { palabras: ['libro', 'libreria', 'cuaderno', 'papeleria', 'copias', 'impresion'], icon: 'book', tint: 'indigo' },
  { palabras: ['computadora', 'laptop', 'tablet', 'audifonos', 'electronica'], icon: 'laptop', tint: 'blue' },
  { palabras: ['oficina', 'coworking', 'trabajo'], icon: 'briefcase', tint: 'indigo' },

  // Compras y otros
  { palabras: ['ropa', 'zapatos', 'tenis', 'playera', 'pantalon', 'vestido'], icon: 'shirt', tint: 'indigo' },
  { palabras: ['amazon', 'mercado libre', 'shein', 'compra', 'tienda'], icon: 'bag-handle', tint: 'blue' },
  { palabras: ['perro', 'gato', 'mascota', 'veterinario', 'croquetas'], icon: 'paw', tint: 'teal' },
  { palabras: ['seguro', 'poliza'], icon: 'shield-checkmark', tint: 'indigo' },
  { palabras: ['tarjeta', 'banco', 'credito', 'prestamo', 'deuda', 'interes'], icon: 'card', tint: 'blue' },
  { palabras: ['ahorro', 'tanda', 'inversion'], icon: 'wallet', tint: 'teal' },
  { palabras: ['propina', 'efectivo'], icon: 'cash', tint: 'teal' },
];

// Quita acentos y pasa a minúsculas: "Cumpleaños" → "cumpleanos"
const normalizar = (texto: string) =>
  texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ñ/g, 'n');

// Palabras cortas (4 letras o menos) deben ir completas: "bar" no es "barbería", "gas" no es "gasolina".
// Las largas basta con que una palabra empiece igual: "super" → "supermercado", "cumple" → "cumpleaños".
const contiene = (texto: string, palabra: string) =>
  palabra.length <= 4 ? (' ' + texto + ' ').includes(' ' + palabra + ' ') : (' ' + texto).includes(' ' + palabra);

export const iconoDeGasto = (concepto: string): { icon: IconName; tint: TintName } => {
  const texto = normalizar(concepto).replace(/[^a-z0-9 ]/g, ' ');
  const regla = reglas.find((r) => r.palabras.some((p) => contiene(texto, p)));
  return regla ? { icon: regla.icon, tint: regla.tint } : { icon: 'receipt', tint: 'gray' };
};
