

export type AlertButton = {
  text: string;
  destructive?: boolean;
};

export type AlertDialog = {
  titulo: string;
  mensaje: string;
  botones: AlertButton[];
  resolver?: (resultado: boolean | number) => void;
};

let actual: AlertDialog | null = null;
const pendientes: AlertDialog[] = [];
const listeners = new Set<() => void>();

const notificar = () => {
  listeners.forEach((listener) => listener());
};

const mostrar = (alerta: AlertDialog) => {
  if (actual) {
    pendientes.push(alerta);
  } else {
    actual = alerta;
  }

  notificar();
};

export const obtenerAviso = () => actual;

export const suscribirAvisos = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

export const cerrarAviso = (resultado: boolean | number = false) => {
  if (!actual) return;

  const cerrar = actual;
  actual = pendientes.shift() ?? null;

  cerrar.resolver?.(resultado);
  notificar();
};

export const avisar = (titulo: string, mensaje: string) => {
  mostrar({
    titulo,
    mensaje,
    botones: [{ text: 'Entendido' }],
  });
};

export const confirmar = (
  titulo: string,
  mensaje: string,
  textoAceptar: string,
  destructivo = false
): Promise<boolean> => {
  return new Promise((resolve) => {
    mostrar({
      titulo,
      mensaje,
      botones: [
        { text: 'Cancelar' },
        { text: textoAceptar, destructive: destructivo },
      ],
      resolver: (resultado) => resolve(resultado === 1),
    });
  });
};

// NUEVO (damc2): varias opciones y "Cancelar" al final. Regresa el número de la opción o -1 si cancela.
export const elegirOpcion = (
  titulo: string,
  mensaje: string,
  opciones: AlertButton[]
): Promise<number> => {
  return new Promise((resolve) => {
    mostrar({
      titulo,
      mensaje,
      botones: [...opciones, { text: 'Cancelar' }],
      resolver: (resultado) =>
        resolve(typeof resultado === 'number' && resultado < opciones.length ? resultado : -1),
    });
  });
};

export const mensajeDeError = (
  error: any,
  generico: string
): string => error?.response?.data?.mensaje || generico;

