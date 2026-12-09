import type { IconName } from '../components/IOS';

// NUEVO (mig4): para qué es el grupo. Cada uso es una plantilla: cambia el ícono del grupo, las ideas de
// pagos fijos, el ejemplo del concepto en Nuevo gasto y si "Primeros pasos" pide un pago fijo.
export type Uso = 'Roomies' | 'Viaje' | 'Evento' | 'Pareja' | 'Amigos';

export interface Plantilla {
  uso: Uso;
  titulo: string; // en la lista "¿Para qué es el grupo?"
  sub: string; // qué te prepara
  icono: IconName;
  ideasFijos: string[]; // vacío = este tipo de grupo no suele tener pagos fijos
  ejemploGasto: string; // "Ej. ..." en el concepto de Nuevo gasto
  paso: string | null; // el paso de pagos fijos en "Primeros pasos"; null = no se pide (viaje, evento, amigos)
}

export const PLANTILLAS: Plantilla[] = [
  {
    uso: 'Roomies',
    titulo: 'Vivir con roomies',
    sub: 'Renta, luz, internet y el súper',
    icono: 'home',
    ideasFijos: ['Renta', 'Luz', 'Internet', 'Agua', 'Gas', 'Limpieza'],
    ejemploGasto: 'Ej. Súper de la semana',
    paso: 'Agrega la renta como pago fijo',
  },
  {
    uso: 'Viaje',
    titulo: 'Un viaje',
    sub: 'Hospedaje, transporte y comidas',
    icono: 'airplane',
    ideasFijos: [],
    ejemploGasto: 'Ej. Hospedaje',
    paso: null,
  },
  {
    uso: 'Evento',
    titulo: 'Una fiesta o evento',
    sub: 'Comida, bebidas y decoración',
    icono: 'balloon',
    ideasFijos: [],
    ejemploGasto: 'Ej. Bebidas',
    paso: null,
  },
  {
    uso: 'Pareja',
    titulo: 'En pareja',
    sub: 'La casa, el súper y las salidas',
    icono: 'heart',
    ideasFijos: ['Renta', 'Luz', 'Internet', 'Netflix', 'Spotify', 'Gimnasio'],
    ejemploGasto: 'Ej. Cena',
    paso: 'Agrega un pago fijo, como la renta',
  },
  {
    uso: 'Amigos',
    titulo: 'Salidas con amigos',
    sub: 'Cenas, cine y lo que se ofrezca',
    icono: 'people',
    ideasFijos: [],
    ejemploGasto: 'Ej. Cena en restaurante',
    paso: null,
  },
];

export const plantillaDe = (uso?: string | null): Plantilla | null => PLANTILLAS.find((p) => p.uso === uso) ?? null;

// Ideas de pagos fijos cuando no hay plantilla (o en Mis gastos)
export const IDEAS_FIJOS = ['Renta', 'Luz', 'Internet', 'Agua', 'Celular', 'Netflix', 'Spotify', 'Gimnasio'];

// Ícono del grupo: el de su plantilla, o personas si no eligieron
export const iconoGrupo = (uso?: string | null): IconName => plantillaDe(uso)?.icono ?? 'people';
