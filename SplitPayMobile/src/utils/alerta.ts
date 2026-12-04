

export type AlertButton = {
  text: string;
  destructive?: boolean;
};

export type AlertDialog = {
  titulo: string;
  mensaje: string;
  botones: AlertButton[];
  resolver?: (resultado: boolean) => void;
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

export const cerrarAviso = (resultado = false) => {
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
      resolver: resolve,
    });
  });
};

export const mensajeDeError = (
  error: any,
  generico: string
): string => error?.response?.data?.mensaje || generico;

