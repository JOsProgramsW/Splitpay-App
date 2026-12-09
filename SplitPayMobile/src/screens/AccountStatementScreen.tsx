import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Share, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { estadoCuentaService } from '../services/estadoCuentaService';
import { MiGrupo } from '../types/grupos';
import { EstadoCuenta } from '../types/estadoCuenta';
import { Section, Row, Field, Button, Segmented, FadeIn, Avatar, IconTile, Progress, Esqueleto } from '../components/IOS';
import { iconoDeGasto } from '../utils/iconos';
import { StatusBadge } from '../components/StatusBadge';
import { colors, type, formatMoney, softShadow } from '../theme/ios';
import { DateField } from '../components/DateField';
import { esFechaValida, fechaLegible, rangoEsteMes, rangoMesPasado, rangoUltimos3Meses } from '../utils/fechas';
import { avisar, mensajeDeError } from '../utils/alerta';
import { exportarPdf, exportarExcel } from '../utils/exportar';

type Rango = 'Mes' | 'Anterior' | 'Trimestre' | 'Otro';

// NUEVO (estado de cuenta): el usuario elige un rango de fechas y uno o varios grupos,
// y obtiene sus cuotas, lo pagado y lo pendiente. Se puede compartir como texto.
// CAMBIO (iOS v2): tarjeta de resumen con degradado, avatares por grupo e iconos por concepto.
// CAMBIO (mig2): ya no hay que tocar "Generar": el estado de cuenta se arma solo al abrir la pantalla
// (este mes, grupo activo) y cada vez que cambias el periodo o los grupos.
// NUEVO (mig2): exportar a PDF y a Excel, además de compartir como texto.
// CAMBIO (mig4): cada estado de cuenta es de donde estás (Mis gastos o el grupo); no se mezclan.
// Otros grupos se agregan solo si la persona quiere. Las fechas solo aparecen con "Otro" y sin textos de pie.
export default function AccountStatementScreen() {
  const { grupoActivo } = useAuth();
  const [verOtros, setVerOtros] = useState(false);
  const [grupos, setGrupos] = useState<MiGrupo[]>([]);
  const [seleccionados, setSeleccionados] = useState<number[]>([]);
  const [rango, setRango] = useState<Rango>('Mes');
  const [desde, setDesde] = useState(rangoEsteMes().desde);
  const [hasta, setHasta] = useState(rangoEsteMes().hasta);
  const [estado, setEstado] = useState<EstadoCuenta | null>(null);
  const [generando, setGenerando] = useState(false);
  const [exportando, setExportando] = useState<'pdf' | 'excel' | null>(null); // NUEVO (mig2)

  useFocusEffect(
    useCallback(() => {
      grupoService.misGrupos().then((lista) => {
        setGrupos(lista);
        // Por defecto solo el grupo donde estás
        if (grupoActivo) setSeleccionados([grupoActivo.grupoId]);
      });
    }, [])
  );

  const cambiarRango = (r: Rango) => {
    setRango(r);
    const valores = r === 'Mes' ? rangoEsteMes() : r === 'Anterior' ? rangoMesPasado() : r === 'Trimestre' ? rangoUltimos3Meses() : null;
    if (valores) {
      setDesde(valores.desde);
      setHasta(valores.hasta);
    }
  };

  const alternarGrupo = (id: number) =>
    setSeleccionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // NUEVO (mig2): se vuelve a generar solo cuando cambian las fechas o los grupos
  useEffect(() => {
    if (seleccionados.length === 0 || !esFechaValida(desde) || !esFechaValida(hasta) || desde > hasta) {
      setEstado(null);
      return;
    }
    generar();
  }, [desde, hasta, seleccionados.join(',')]);

  const generar = async () => {
    try {
      setGenerando(true);
      setEstado(await estadoCuentaService.generar(desde, hasta, seleccionados));
    } catch (error: any) {
      avisar('Error', error.response?.data?.mensaje || 'No se pudo generar el estado de cuenta.');
    } finally {
      setGenerando(false);
    }
  };

  // En Mis gastos todo lo pagaste tú: no hay pagado ni pendiente
  const soloPersonal = seleccionados.length > 0 && seleccionados.every((id) => grupos.find((g) => g.grupoId === id)?.esPersonal);
  const nombreDe = (g: { nombreGrupo: string; esPersonal?: boolean }) => (g.esPersonal ? 'Mis gastos' : g.nombreGrupo);
  const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace('-', ' '); // CAMBIO (mig2): "3 dic" en vez de "03-dic"

  const compartir = () => {
    if (!estado) return;
    let texto = `ESTADO DE CUENTA - SplitPay\n${estado.nombreUsuario}\nDel ${desde} al ${hasta}\n\n`;
    estado.grupos.forEach((g) => {
      texto += `▸ ${g.nombreGrupo}\n`;
      g.movimientos.forEach((m) => {
        texto += `  ${fecha(m.fecha)}  ${m.concepto}: ${formatMoney(m.miCuota)} (${m.estadoPago})\n`;
      });
      texto += `  Pagado ${formatMoney(g.totalPagado)} · Pendiente ${formatMoney(g.totalPendiente)}\n\n`;
    });
    texto += `TOTAL: ${formatMoney(estado.totalAsignado)}\nPagado: ${formatMoney(estado.totalPagado)}\nPendiente: ${formatMoney(estado.totalPendiente)}`;
    Share.share({ message: texto });
  };

  // NUEVO (mig2)
  const exportar = async (tipo: 'pdf' | 'excel') => {
    if (!estado || exportando) return;
    try {
      setExportando(tipo);
      if (tipo === 'pdf') await exportarPdf(estado, desde, hasta);
      else await exportarExcel(desde, hasta, seleccionados);
    } catch (error) {
      avisar('No se pudo exportar', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setExportando(null);
    }
  };

  return (
    <ScrollView style={styles.container} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      <Section title="Periodo">
        <View style={{ padding: 8 }}>
          <Segmented
            options={['Mes', 'Anterior', 'Trimestre', 'Otro'] as const}
            labels={{ Mes: 'Este mes', Anterior: 'Mes pasado', Trimestre: '3 meses', Otro: 'Otro' }}
            value={rango}
            onChange={cambiarRango}
          />
        </View>
        {/* CAMBIO: calendario en lugar de escribir AAAA-MM-DD. CAMBIO (mig4): solo con "Otro" */}
        {rango === 'Otro' ? (
          <>
            <DateField label="Desde" value={desde} onChange={setDesde} />
            <DateField label="Hasta" value={hasta} onChange={setHasta} />
          </>
        ) : null}
      </Section>

      {/* CAMBIO (mig4): primero donde estás; los demás grupos solo si los agregas */}
      <Section title="Incluye" index={1}>
        {grupos
          .filter((g) => g.grupoId === grupoActivo?.grupoId || verOtros || (seleccionados.includes(g.grupoId) && g.grupoId !== grupoActivo?.grupoId))
          .sort((a, b) => (a.grupoId === grupoActivo?.grupoId ? -1 : b.grupoId === grupoActivo?.grupoId ? 1 : 0))
          .map((g) => (
            <Row
              key={g.grupoId}
              left={<Avatar nombre={nombreDe(g)} size={34} />}
              title={nombreDe(g)}
              chevron={false}
              marcada={seleccionados.includes(g.grupoId)}
              onPress={() => alternarGrupo(g.grupoId)}
              right={
                <View style={[styles.checkCirculo, seleccionados.includes(g.grupoId) && styles.checkActivo]}>
                  {seleccionados.includes(g.grupoId) ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
                </View>
              }
            />
          ))}
        {grupos.length > 1 && !verOtros ? (
          <Row icon="add" tint="blue" title="Agregar otros grupos" chevron={false} onPress={() => setVerOtros(true)} />
        ) : null}
      </Section>

      {/* NUEVO (mig2): mientras se arma, bloques que respiran; si falta algo, se dice qué */}
      {generando && !estado ? (
        <View style={{ marginHorizontal: 16, gap: 10, marginBottom: 28 }}>
          <Esqueleto alto={120} redondeo={18} />
          <Esqueleto alto={56} redondeo={12} />
        </View>
      ) : null}
      {seleccionados.length === 0 ? <Text style={styles.aviso}>Marca al menos uno.</Text> : null}
      {desde > hasta ? <Text style={styles.aviso}>La fecha inicial no puede ser mayor a la final.</Text> : null}

      {estado && (
        <>
          <FadeIn style={styles.resumen}>
              {/* CAMBIO (mig2): fechas legibles y aclara que es TU parte, no el gasto del grupo */}
              <Text style={styles.resumenLabel}>
                {soloPersonal ? 'Gastaste' : 'Tu parte'} del {fechaLegible(desde)} al {fechaLegible(hasta)}
              </Text>
              <Text style={styles.resumenTotal}>{formatMoney(estado.totalAsignado)}</Text>
              {!soloPersonal ? (
              <>
              <View style={{ marginTop: 14 }}>
                <Progress
                  value={estado.totalAsignado > 0 ? estado.totalPagado / estado.totalAsignado : 0}
                  color={colors.green}
                  track={colors.fill}
                  height={6}
                />
              </View>
              <View style={styles.resumenFila}>
                <View style={{ flex: 1 }}>
                  <View style={styles.leyenda}>
                    <View style={[styles.punto, { backgroundColor: colors.green }]} />
                    <Text style={styles.resumenLabel}>Pagado</Text>
                  </View>
                  <Text style={[styles.resumenValor, { color: colors.green }]}>{formatMoney(estado.totalPagado)}</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <View style={styles.leyenda}>
                    <View style={[styles.punto, { backgroundColor: colors.fill }]} />
                    <Text style={styles.resumenLabel}>Pendiente</Text>
                  </View>
                  <Text style={[styles.resumenValor, { color: colors.red }]}>{formatMoney(estado.totalPendiente)}</Text>
                </View>
              </View>
              </>
              ) : null}
          </FadeIn>

          {estado.grupos.map((g, i) => (
            <Section
              key={g.grupoId}
              index={i + 1}
              title={grupos.find((x) => x.grupoId === g.grupoId)?.esPersonal ? 'Mis gastos' : g.nombreGrupo}
            >
              {g.movimientos.length === 0 ? (
                <Row title="Sin movimientos en este periodo" chevron={false} />
              ) : (
                g.movimientos.map((m) => (
                  <View key={m.gastoId} style={styles.mov}>
                    <IconTile {...iconoDeGasto(m.concepto)} size={32} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.movTitulo} numberOfLines={1}>{m.concepto}</Text>
                      <Text style={styles.movSub}>
                        {fecha(m.fecha)} · Total {formatMoney(m.montoTotalGasto)}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Text style={styles.movMonto}>{formatMoney(m.miCuota)}</Text>
                      <StatusBadge estado={m.estadoPago} />
                    </View>
                  </View>
                ))
              )}
            </Section>
          ))}

          {/* CAMBIO (mig2): PDF y Excel además de compartir como texto */}
          <Section title="Exportar" index={estado.grupos.length + 1}>
            <Row
              icon="document-text"
              tint="blue"
              title="Descargar en PDF"
              onPress={() => exportar('pdf')}
              right={exportando === 'pdf' ? <ActivityIndicator /> : undefined}
            />
            <Row
              icon="grid"
              tint="blue"
              title="Descargar en Excel"
              onPress={() => exportar('excel')}
              right={exportando === 'excel' ? <ActivityIndicator /> : undefined}
            />
            <Row icon="share-outline" tint="blue" title="Compartir como texto" onPress={compartir} />
          </Section>
        </>
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  aviso: { ...type.footnote, color: colors.secondaryLabel, textAlign: 'center', marginHorizontal: 32, marginBottom: 24 },
  container: { flex: 1, backgroundColor: colors.groupedBackground, paddingTop: 12 },
  checkCirculo: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(60,60,67,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkActivo: { backgroundColor: colors.blue, borderColor: colors.blue },
  resumen: {
    marginHorizontal: 16,
    marginBottom: 24,
    padding: 20,
    borderRadius: 18,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...softShadow,
  },
  resumenLabel: { ...type.footnote, color: colors.secondaryLabel, fontWeight: '600' },
  resumenTotal: { fontSize: 38, fontWeight: '800', letterSpacing: -1, color: colors.label, marginTop: 2, fontVariant: ['tabular-nums'] },
  resumenFila: { flexDirection: 'row', marginTop: 12 },
  leyenda: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  punto: { width: 8, height: 8, borderRadius: 4 },
  resumenValor: { ...type.headline, marginTop: 2, fontVariant: ['tabular-nums'] },
  mov: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, gap: 12 },
  movTitulo: { ...type.body, color: colors.label },
  movSub: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
  movMonto: { ...type.headline, color: colors.label, fontVariant: ['tabular-nums'] },
});
