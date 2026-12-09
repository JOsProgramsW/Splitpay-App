import { useRefresco } from '../utils/refresco';
import React, { useState, useCallback, useLayoutEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch, RefreshControl, Platform } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { recurrenteService } from '../services/recurrenteService';
import { GastoRecurrente } from '../types/recurrentes';
import { Section, Row, IconTile, Chip, Pressy, FadeIn, Button, Esqueleto, vibrar } from '../components/IOS';
import { Ionicons } from '@expo/vector-icons';
import { colors, type, formatMoney, raisedShadow } from '../theme/ios';
import { iconoDeGasto } from '../utils/iconos';
import { avisar, confirmar } from '../utils/alerta';
import { plantillaDe, IDEAS_FIJOS } from '../utils/plantillas'; // NUEVO (mig4): ideas según para qué es el grupo
import { recordatoriosSoportados, recordatoriosActivos, activarRecordatorios, desactivarRecordatorios, programarRecordatorios } from '../utils/recordatorios';

// Pagos periódicos: lista de gastos que se repiten. El admin puede pausarlos (switch),
// eliminarlos (mantener presionado) y crear nuevos (botón "+" del encabezado).
// CAMBIO (iOS v2): icono por concepto, chips de frecuencia, resumen mensual y estado vacío ilustrado.
// CAMBIO (mig2): para eliminar basta TOCAR el pago (antes había que mantenerlo presionado y nadie lo descubría,
// y en la PC no funcionaba).
// NUEVO (mig2): "Recordarme un día antes" (notificación en el teléfono a las 9:00 antes de cada cobro).
export default function RecurringPaymentsScreen() {
  const { esAdmin, esPersonal, grupoActivo } = useAuth();
  const [avisos, setAvisos] = useState(false); // NUEVO (mig2): recordatorios activados en este teléfono
  const navigation = useNavigation<any>();
  const [lista, setLista] = useState<GastoRecurrente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [registrando, setRegistrando] = useState<number | null>(null);
  const [errorCarga, setErrorCarga] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: esAdmin
        ? () => (
            <Pressy accessibilityLabel="Nuevo pago fijo" onPress={() => navigation.navigate('CreateRecurring')} style={[styles.headerBtn, raisedShadow]}>
              <Ionicons name="add" size={22} color="#FFFFFF" />
            </Pressy>
          )
        : undefined,
    });
  }, [navigation, esAdmin]);

  const cargar = async () => {
    try {
      setCargando(true);
      const datos = await recurrenteService.listar();
      setLista(datos);
      setErrorCarga(false);
      setAvisos(await recordatoriosActivos());
      if (grupoActivo) programarRecordatorios(datos, grupoActivo); // NUEVO (mig2)
    } catch (error) {
      setErrorCarga(true);
    } finally {
      setCargando(false);
    }
  };
  const refresco = useRefresco(cargar); // NUEVO (mig2): ya no se activa solo al volver a la pantalla

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [])
  );

  const alternar = async (r: GastoRecurrente, activo: boolean) => {
    try {
      await recurrenteService.cambiarEstado(r.recurrenteId, activo);
      setLista((prev) => prev.map((x) => (x.recurrenteId === r.recurrenteId ? { ...x, activo } : x)));
    } catch (error: any) {
      avisar('Error', error.response?.data?.mensaje || 'No se pudo actualizar.');
    }
  };

  const registrar = async (r: GastoRecurrente) => {
    if (!(await confirmar('Registrar pago', `¿Ya pagaste ${formatMoney(r.montoTotal)} de ${r.concepto}? Se registrará a tu nombre.`, 'Sí, ya pagué'))) return;
    try {
      setRegistrando(r.recurrenteId);
      await recurrenteService.registrarPago(r.recurrenteId, r.proximaFecha);
      await cargar();
      avisar('Pago registrado', 'El gasto ya aparece en tu lista.');
    } catch (error: any) {
      avisar('No se pudo registrar', error.response?.data?.mensaje || 'Intenta de nuevo.');
      await cargar();
    } finally { setRegistrando(null); }
  };

  // NUEVO (mig2): encender o apagar los recordatorios (pide permiso la primera vez)
  const cambiarAvisos = async (valor: boolean) => {
    if (!valor) {
      await desactivarRecordatorios();
      return setAvisos(false);
    }
    if (!(await activarRecordatorios()))
      return avisar('Sin permiso', 'Para recibir recordatorios, permite las notificaciones de Expo Go en los ajustes del teléfono.');
    setAvisos(true);
    if (grupoActivo) await programarRecordatorios(lista, grupoActivo);
  };

  const eliminar = (r: GastoRecurrente) => {
    if (!esAdmin) return;
    confirmar('Eliminar pago fijo', `"${r.concepto}" dejará de generarse. Los gastos ya creados se conservan.`, 'Eliminar', true).then(
      async (ok) => {
        if (!ok) return;
        await recurrenteService.eliminar(r.recurrenteId);
        vibrar('aviso'); // NUEVO (mig3)
        cargar();
      }
    );
  };

  const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  const colorFrecuencia = { Semanal: colors.teal, Quincenal: colors.blue, Mensual: colors.blue } as Record<string, string>;

  // Equivalente mensual aproximado de lo activo (semanal ×4.33, quincenal ×2)
  const mensual = lista
    .filter((r) => r.activo)
    .reduce((s, r) => s + r.montoTotal * (r.frecuencia === 'Semanal' ? 4.33 : r.frecuencia === 'Quincenal' ? 2 : 1), 0);

  return (
    <ScrollView
      style={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl {...refresco} tintColor={colors.blue} />}
    >
      {errorCarga ? (
        <FadeIn style={styles.vacio}>
          <IconTile icon="cloud-offline" tint="gray" size={60} />
          <Text style={styles.vacioTitulo}>No se pudieron cargar los pagos</Text>
          <Text style={styles.vacioTexto}>Revisa tu conexión e intenta de nuevo.</Text>
          <Button title="Intentar de nuevo" icon="refresh" onPress={cargar} loading={cargando} style={{ alignSelf: 'stretch', marginTop: 20 }} />
        </FadeIn>
      ) : cargando && lista.length === 0 ? (
        <View style={{ margin: 16, gap: 12 }}>
          <Esqueleto alto={120} redondeo={18} />
          <Esqueleto alto={72} redondeo={18} />
        </View>
      ) : lista.length === 0 ? (
        <FadeIn style={styles.vacio}>
          <IconTile icon="repeat" tint="blue" size={60} />
          <Text style={styles.vacioTitulo}>Sin pagos fijos</Text>
          <Text style={styles.vacioTexto}>
            {esPersonal ? 'Programa la renta, Netflix o el gimnasio y te avisamos antes de cada cobro.' : 'Programa la renta, el internet o la luz y se divide en el grupo cada vez.'}
          </Text>
          {esAdmin ? (
            <>
              <Button title="Programar el primero" onPress={() => navigation.navigate('CreateRecurring')} style={{ alignSelf: 'stretch', marginTop: 20 }} />
              {/* NUEVO (mig2): ideas para empezar; abren el formulario con el concepto ya escrito */}
              <Text style={styles.ideasTitulo}>O empieza con uno de estos</Text>
              <View style={styles.ideas}>
                {(esPersonal ? IDEAS_FIJOS : plantillaDe(grupoActivo?.uso)?.ideasFijos.length ? plantillaDe(grupoActivo?.uso)!.ideasFijos : IDEAS_FIJOS).map((idea, i) => (
                  <FadeIn key={idea} index={i + 1}>
                    <Pressy onPress={() => navigation.navigate('CreateRecurring', { concepto: idea })} style={styles.idea}>
                      <IconTile {...iconoDeGasto(idea)} size={26} />
                      <Text style={styles.ideaTexto}>{idea}</Text>
                    </Pressy>
                  </FadeIn>
                ))}
              </View>
            </>
          ) : null}
        </FadeIn>
      ) : (
        <>
          <FadeIn style={styles.resumen}>
            <Text style={styles.resumenLabel}>Compromiso mensual estimado</Text>
            <Text style={styles.resumenMonto}>{formatMoney(mensual)}</Text>
            {/* CAMBIO: solo se dice cuántos están en pausa, si hay */}
            {lista.some((r) => !r.activo) ? (
              <Text style={styles.resumenSub}>{lista.filter((r) => !r.activo).length} en pausa</Text>
            ) : null}
          </FadeIn>

          <Section
            index={1}
            footer={esAdmin ? 'El interruptor lo pausa; toca el nombre para eliminarlo.' : undefined}
          >
            {lista.map((r) => {
              const { icon, tint } = iconoDeGasto(r.concepto);
              return (
                <View key={r.recurrenteId}>
                <Row
                  left={<View style={{ opacity: r.activo ? 1 : 0.4 }}><IconTile icon={icon} tint={tint} size={34} /></View>}
                  title={r.concepto}
                  subtitle={r.activo ? `${formatMoney(r.montoTotal)} · próximo ${fecha(r.proximaFecha)}` : `${formatMoney(r.montoTotal)} · en pausa`}
                  onPress={esAdmin ? () => eliminar(r) : undefined}
                  chevron={false}
                  right={
                    <View style={styles.derecha}>
                      <Chip text={r.frecuencia} color={r.activo ? colorFrecuencia[r.frecuencia] ?? colors.blue : colors.gray} />
                      <Switch
                        value={r.activo}
                        disabled={!esAdmin}
                        onValueChange={(v) => alternar(r, v)}
                        trackColor={{ true: colors.green, false: colors.fill }}
                        thumbColor="#FFFFFF"
                        {...({ activeThumbColor: '#FFFFFF' } as object)}
                      />
                    </View>
                  }
                />
                {r.activo ? <View style={{ paddingHorizontal: 16, paddingBottom: 12, alignItems: 'flex-end' }}>
                  <Button title="Ya pagué" variant="tinted" size="small" onPress={() => registrar(r)} loading={registrando === r.recurrenteId} disabled={registrando !== null} />
                </View> : null}
                </View>
              );
            })}
          </Section>

          {/* NUEVO (mig2): recordatorios en el teléfono */}
          {recordatoriosSoportados ? (
            <Section index={2} footer="Te llega un aviso a las 9:00 un día antes de cada cobro. Se guarda en este teléfono.">
              <Row
                icon="notifications"
                tint="blue"
                title="Recordarme un día antes"
                chevron={false}
                right={
                  <Switch
                    value={avisos}
                    onValueChange={cambiarAvisos}
                    trackColor={{ true: colors.green, false: colors.fill }}
                    thumbColor="#FFFFFF"
                  />
                }
              />
            </Section>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  ideasTitulo: { ...type.footnote, color: colors.secondaryLabel, marginTop: 28, marginBottom: 10 },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  idea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 14,
    backgroundColor: colors.card,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  ideaTexto: { ...type.subhead, fontWeight: '600', color: colors.label },
  container: { flex: 1, backgroundColor: colors.groupedBackground, paddingTop: 8 },
  headerBtn: { marginRight: Platform.OS === 'web' ? 16 : 0, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  resumen: { marginHorizontal: 20, marginBottom: 18 },
  resumenLabel: { ...type.subhead, color: colors.secondaryLabel, fontWeight: '500' },
  resumenMonto: { fontSize: 36, fontWeight: '800', letterSpacing: -1, color: colors.label, fontVariant: ['tabular-nums'] },
  resumenSub: { ...type.footnote, color: colors.secondaryLabel, fontWeight: '500' },
  derecha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vacio: { alignItems: 'center', paddingHorizontal: 36, marginTop: 70 },
  vacioTitulo: { ...type.title2, color: colors.label, marginTop: 18 },
  vacioTexto: { ...type.subhead, color: colors.secondaryLabel, textAlign: 'center', marginTop: 6, lineHeight: 21 },
});
