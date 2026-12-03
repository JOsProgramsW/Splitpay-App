import { Platform, Share } from 'react-native';
import { avisar } from './alerta';

// NUEVO (mig2, frontend): textos que se repetían en varias pantallas.

// "Admin" / "Miembro" tal como viene de la API → texto para mostrar
export const nombreRol = (rol?: string) => (rol === 'Admin' ? 'Administrador' : 'Miembro');

// plural(1, 'gasto') → "1 gasto"; plural(3, 'gasto') → "3 gastos"
export const plural = (n: number, palabra: string, plural = palabra + 's') => `${n} ${n === 1 ? palabra : plural}`;

// Comparte el código de invitación. En el teléfono abre la hoja de compartir;
// en la PC lo copia (si el navegador no puede compartir).
export const compartirCodigo = async (nombreGrupo: string, codigo: string) => {
  const mensaje = `Únete a mi grupo "${nombreGrupo}" en SplitPay con el código ${codigo}`;
  try {
    if (Platform.OS !== 'web') {
      await Share.share({ message: mensaje });
      return;
    }
    const nav: any = globalThis.navigator;
    if (nav?.share) {
      await nav.share({ text: mensaje });
    } else {
      await nav.clipboard.writeText(codigo);
      avisar('Código copiado', `Pégalo en un mensaje para invitar a alguien: ${codigo}`);
    }
  } catch {
    // Se canceló o el navegador no lo permite: al menos mostramos el código
    avisar('Código de invitación', codigo);
  }
};
