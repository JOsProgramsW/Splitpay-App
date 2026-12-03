import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { storage } from './storage';
import { GastoRecurrente } from '../types/recurrentes';
import { formatMoney } from '../theme/ios';

// NUEVO (mig2): recordatorios de pagos periódicos.
//  - En la app: Inicio muestra los cobros de los próximos 7 días (funciona en el teléfono y en la PC).
//  - En el teléfono: si los activas en Periódicos, llega una notificación a las 9:00 un día antes de cada cobro.
// Método simple: son notificaciones LOCALES (las programa el mismo teléfono con la fecha que ya da la API),
// no hace falta un servidor de notificaciones. Cada vez que se abre Inicio o Periódicos se vuelven a programar.

export const recordatoriosSoportados = Platform.OS !== 'web';
const CLAVE_ACTIVOS = 'recordatorios_activos';
const claveIds = (grupoId: number) => `recordatorios_ids_${grupoId}`;

// Mientras la app está abierta, la notificación también se muestra
if (recordatoriosSoportados) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export const recordatoriosActivos = async () => recordatoriosSoportados && (await storage.get(CLAVE_ACTIVOS)) === '1';

// Pide permiso; regresa false si la persona no lo dio
export async function activarRecordatorios(): Promise<boolean> {
  if (!recordatoriosSoportados) return false;
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('recordatorios', { name: 'Recordatorios de pagos', importance: Notifications.AndroidImportance.HIGH });
  const permiso = await Notifications.requestPermissionsAsync();
  if (permiso.status !== 'granted') return false;
  await storage.set(CLAVE_ACTIVOS, '1');
  return true;
}

export async function desactivarRecordatorios() {
  await storage.remove(CLAVE_ACTIVOS);
  if (recordatoriosSoportados) await Notifications.cancelAllScheduledNotificationsAsync();
}

// Las 9:00 de un día
const alasNueve = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0, 0);

// Vuelve a programar los avisos de un grupo (borra los que había y crea uno por cada pago activo)
export async function programarRecordatorios(lista: GastoRecurrente[], grupo: { grupoId: number; nombreGrupo: string; esPersonal?: boolean }) {
  if (!(await recordatoriosActivos())) return;
  try {
    const anteriores: string[] = JSON.parse((await storage.get(claveIds(grupo.grupoId))) ?? '[]');
    await Promise.all(anteriores.map((id) => Notifications.cancelScheduledNotificationAsync(id)));

    const ahora = new Date();
    const ids: string[] = [];
    for (const r of lista.filter((x) => x.activo)) {
      const cobro = new Date(r.proximaFecha);
      let aviso = alasNueve(new Date(cobro.getTime() - 24 * 60 * 60 * 1000)); // un día antes
      let cuando = 'Mañana';
      if (aviso <= ahora) {
        aviso = alasNueve(cobro); // si ya pasó, el mismo día
        cuando = 'Hoy';
      }
      if (aviso <= ahora) continue;
      ids.push(
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${cuando} se cobra ${r.concepto}`,
            body: grupo.esPersonal ? formatMoney(r.montoTotal) : `${formatMoney(r.montoTotal)} en ${grupo.nombreGrupo}`,
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: aviso, channelId: 'recordatorios' },
        })
      );
    }
    await storage.set(claveIds(grupo.grupoId), JSON.stringify(ids));
  } catch (error) {
    console.warn('No se pudieron programar los recordatorios:', error);
  }
}

// Pagos activos que se cobran en los próximos días (para Inicio)
export const proximosCobros = (lista: GastoRecurrente[], dias = 7) => {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const limite = hoy.getTime() + dias * 24 * 60 * 60 * 1000;
  return lista
    .filter((r) => r.activo && new Date(r.proximaFecha).getTime() <= limite)
    .sort((a, b) => new Date(a.proximaFecha).getTime() - new Date(b.proximaFecha).getTime());
};

// "hoy", "mañana", "en 3 días"
export const cuandoSeCobra = (iso: string) => {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const d = new Date(iso);
  d.setHours(0, 0, 0, 0);
  const dias = Math.round((d.getTime() - hoy.getTime()) / (24 * 60 * 60 * 1000));
  return dias <= 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`;
};
