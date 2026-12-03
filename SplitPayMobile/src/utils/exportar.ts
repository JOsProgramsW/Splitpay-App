import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import apiClient from '../api/apiClient';
import { EstadoCuenta } from '../types/estadoCuenta';
import { formatMoney } from '../theme/ios';
import { fechaLegible } from './fechas';

// NUEVO (mig2): exportar el estado de cuenta.
//  - PDF: la app arma una página HTML con el mismo diseño y expo-print la convierte en PDF.
//  - Excel: la API arma el archivo .xlsx (ClosedXML) y la app lo descarga.
// En el teléfono el archivo se abre en el menú de compartir (guardar en Archivos, WhatsApp, correo...).
// En la PC el PDF abre el diálogo de imprimir ("Guardar como PDF") y el Excel se descarga directo.

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const nombreArchivo = (desde: string, hasta: string, ext: string) => `estado-de-cuenta-${desde}-a-${hasta}.${ext}`;
const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const estadoLegible = (e: string) => (e === 'EnRevision' ? 'En revisión' : e);
const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

// Comparte (teléfono) un archivo que ya está en el caché, con un nombre legible
async function compartirArchivo(archivo: File, mimeType: string, UTI: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Este teléfono no permite compartir archivos.');
  await Sharing.shareAsync(archivo.uri, { mimeType, UTI, dialogTitle: 'Estado de cuenta' });
}

export function htmlEstadoCuenta(estado: EstadoCuenta, desde: string, hasta: string) {
  const color = { Pagado: '#34C759', Pendiente: '#FF3B30', EnRevision: '#FF9500' } as Record<string, string>;
  const grupos = estado.grupos
    .map(
      (g) => `
      <h2>${escapar(g.nombreGrupo)}</h2>
      <table>
        <tr><th>Fecha</th><th>Concepto</th><th class="n">Total del gasto</th><th class="n">Tu parte</th><th>Estado</th></tr>
        ${
          g.movimientos.length === 0
            ? '<tr><td colspan="5" class="vacio">Sin movimientos en este periodo</td></tr>'
            : g.movimientos
                .map(
                  (m) => `<tr>
                    <td>${fechaCorta(m.fecha)}</td><td>${escapar(m.concepto)}</td>
                    <td class="n">${formatMoney(m.montoTotalGasto)}</td><td class="n"><b>${formatMoney(m.miCuota)}</b></td>
                    <td><span class="estado" style="color:${color[m.estadoPago] ?? '#8E8E93'}">${estadoLegible(m.estadoPago)}</span></td>
                  </tr>`
                )
                .join('')
        }
      </table>
      <p class="pie">Pagado ${formatMoney(g.totalPagado)} · Pendiente ${formatMoney(g.totalPendiente)}</p>`
    )
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Estado de cuenta</title>
  <style>
    body { font-family: -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; color: #1C1C1E; margin: 32px; }
    .marca { color: #007AFF; font-weight: 800; font-size: 14px; letter-spacing: .5px; }
    h1 { font-size: 26px; margin: 4px 0 2px; }
    .sub { color: #6C6C70; font-size: 13px; margin: 0; }
    .totales { display: flex; gap: 12px; margin: 22px 0 8px; }
    .caja { flex: 1; border: 1px solid #E5E5EA; border-radius: 12px; padding: 12px 14px; }
    .caja span { display: block; color: #6C6C70; font-size: 12px; font-weight: 600; }
    .caja b { font-size: 20px; }
    h2 { font-size: 16px; margin: 26px 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th { text-align: left; color: #FFFFFF; background: #007AFF; padding: 7px 8px; font-weight: 600; }
    td { padding: 7px 8px; border-bottom: 1px solid #E5E5EA; }
    .n { text-align: right; white-space: nowrap; }
    .estado { font-weight: 600; }
    .vacio { color: #8E8E93; text-align: center; }
    .pie { color: #6C6C70; font-size: 12px; margin: 6px 0 0; text-align: right; }
    .generado { color: #8E8E93; font-size: 11px; margin-top: 30px; }
  </style></head><body>
    <div class="marca">SPLITPAY</div>
    <h1>Estado de cuenta</h1>
    <p class="sub">${escapar(estado.nombreUsuario)} · del ${fechaLegible(desde)} al ${fechaLegible(hasta)}</p>
    <div class="totales">
      <div class="caja"><span>Te tocó pagar</span><b>${formatMoney(estado.totalAsignado)}</b></div>
      <div class="caja"><span>Ya pagaste</span><b style="color:#34C759">${formatMoney(estado.totalPagado)}</b></div>
      <div class="caja"><span>Te falta</span><b style="color:#FF3B30">${formatMoney(estado.totalPendiente)}</b></div>
    </div>
    ${grupos}
    <p class="generado">Generado el ${new Date().toLocaleString('es-MX')}</p>
  </body></html>`;
}

export async function exportarPdf(estado: EstadoCuenta, desde: string, hasta: string) {
  const html = htmlEstadoCuenta(estado, desde, hasta);
  if (Platform.OS === 'web') {
    // En la PC: se abre la página en una pestaña y el navegador ofrece "Guardar como PDF"
    const ventana = window.open('', '_blank');
    if (!ventana) throw new Error('El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.');
    ventana.document.write(html);
    ventana.document.close();
    ventana.focus();
    setTimeout(() => ventana.print(), 300);
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  const destino = new File(Paths.cache, nombreArchivo(desde, hasta, 'pdf'));
  await new File(uri).move(destino, { overwrite: true });
  await compartirArchivo(destino, 'application/pdf', 'com.adobe.pdf');
}

export async function exportarExcel(desde: string, hasta: string, grupoIds: number[]) {
  const query = [`desde=${desde}`, `hasta=${hasta}`, ...grupoIds.map((id) => `grupoIds=${id}`)].join('&');
  const nombre = nombreArchivo(desde, hasta, 'xlsx');

  if (Platform.OS === 'web') {
    const r = await apiClient.get(`/EstadoCuenta/excel?${query}`, { responseType: 'blob', timeout: 30000 });
    const url = URL.createObjectURL(new Blob([r.data], { type: XLSX }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const r = await apiClient.get<ArrayBuffer>(`/EstadoCuenta/excel?${query}`, { responseType: 'arraybuffer', timeout: 30000 });
  const archivo = new File(Paths.cache, nombre);
  archivo.create({ overwrite: true });
  await archivo.write(new Uint8Array(r.data));
  await compartirArchivo(archivo, XLSX, 'org.openxmlformats.spreadsheetml.sheet');
}
