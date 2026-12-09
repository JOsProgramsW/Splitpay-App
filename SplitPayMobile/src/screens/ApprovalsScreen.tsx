import { useRefresco } from '../utils/refresco';
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { cuotaService } from '../services/cuotaService';
import { CuotaRevision } from '../types/gastos';
import { Section, FadeIn, IconTile, Avatar, Button, Pressy, vibrar } from '../components/IOS';
import { colors, type, formatMoney } from '../theme/ios';
import { avisar, confirmar, mensajeDeError } from '../utils/alerta';
import { VerComprobante } from '../components/Comprobante';

// NUEVO (registro de pagos): el admin revisa los pagos que reportaron los miembros.
// CAMBIO (pagos mixtos): también lo usa el miembro que pagó una cuenta; la API solo le manda los suyos.
export default function ApprovalsScreen() {
  const navigation = useNavigation<any>();
  const [pagos, setPagos] = useState<CuotaRevision[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [verComprobante, setVerComprobante] = useState<number | null>(null); // NUEVO (mig2)

  const cargar = async () => {
    try {
      setCargando(true);
      setPagos(await cuotaService.listarPorAprobar());
      setErrorCarga(false);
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

  const resolver = async (p: CuotaRevision, aprobar: boolean) => {
    if (!aprobar && !(await confirmar('Rechazar pago', `La cuota de ${p.nombreUsuario} volverá a quedar pendiente.`, 'Rechazar', true))) return;
    try {
      setOcupado(p.cuotaId);
      await (aprobar ? cuotaService.aprobarPago(p.cuotaId) : cuotaService.rechazarPago(p.cuotaId));
      vibrar(aprobar ? 'exito' : 'aviso'); // NUEVO (mig3)
      setPagos((lista) => lista.filter((x) => x.cuotaId !== p.cuotaId));
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'Intenta de nuevo.'));
      cargar();
    } finally {
      setOcupado(null);
    }
  };

  const total = pagos.reduce((s, p) => s + p.montoAsignado, 0);

  return (
    <ScrollView
      style={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl {...refresco} tintColor={colors.blue} />}
    >
      {errorCarga ? (
        <FadeIn style={styles.vacioBox}>
          <IconTile icon="cloud-offline" tint="gray" size={60} />
          <Text style={styles.vacioTitulo}>No se pudieron cargar los pagos</Text>
          <Text style={styles.vacio}>Revisa tu conexión e intenta de nuevo.</Text>
          <Button title="Intentar de nuevo" icon="refresh" onPress={cargar} loading={cargando} style={{ alignSelf: 'stretch', marginTop: 20 }} />
        </FadeIn>
      ) : cargando && pagos.length === 0 ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : pagos.length === 0 ? (
        <FadeIn style={styles.vacioBox}>
          <IconTile icon="checkmark-done" tint="blue" size={60} />
          <Text style={styles.vacioTitulo}>Nada por revisar</Text>
          <Text style={styles.vacio}>Cuando un miembro marque una cuota como pagada aparecerá aquí.</Text>
        </FadeIn>
      ) : (
        <Section
          title={`${pagos.length} ${pagos.length === 1 ? 'pago reportado' : 'pagos reportados'}`}
          footer={`Total por confirmar: ${formatMoney(total)}. Revisa que el dinero haya llegado antes de aprobar.`}
          style={{ marginTop: 12 }}
        >
          {pagos.map((p) => (
            <View key={p.cuotaId} style={styles.item}>
              <Pressy onPress={() => navigation.navigate('ExpenseDetail', { gastoId: p.gastoId })} escala={0.985} atenuar>
                <View style={styles.fila}>
                  <Avatar nombre={p.nombreUsuario} size={38} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nombre} numberOfLines={1}>
                      {p.nombreUsuario}
                    </Text>
                    <Text style={styles.sub} numberOfLines={2}>
                      {p.concepto}
                      {p.fechaPago ? ` · ${new Date(p.fechaPago).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}` : ''}
                      {p.notaPago ? ` · ${p.notaPago}` : ''}
                    </Text>
                  </View>
                  <Text style={styles.monto}>{formatMoney(p.montoAsignado)}</Text>
                </View>
              </Pressy>
              <View style={styles.acciones}>
                {/* NUEVO (mig2): si el miembro mandó foto del comprobante, se puede ver antes de aprobar */}
                {p.tieneComprobante ? (
                  <Button title="Comprobante" variant="plain" size="small" icon="image-outline" onPress={() => setVerComprobante(p.cuotaId)} />
                ) : null}
                <Button title="Rechazar" variant="gray" size="small" onPress={() => resolver(p, false)} disabled={ocupado !== null} />
                <Button
                  title="Aprobar"
                  variant="tinted"
                  size="small"
                  icon="checkmark"
                  color={colors.green}
                  onPress={() => resolver(p, true)}
                  loading={ocupado === p.cuotaId}
                />
              </View>
            </View>
          ))}
        </Section>
      )}
      <VerComprobante cuotaId={verComprobante} onCerrar={() => setVerComprobante(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  item: { paddingVertical: 12, paddingHorizontal: 16, gap: 10 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nombre: { ...type.headline, color: colors.label },
  sub: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
  monto: { ...type.headline, fontWeight: '700', color: colors.label, fontVariant: ['tabular-nums'] },
  acciones: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  vacioBox: { alignItems: 'center', marginTop: 60, paddingHorizontal: 40 },
  vacioTitulo: { ...type.title3, color: colors.label, marginTop: 16 },
  vacio: { ...type.subhead, textAlign: 'center', color: colors.secondaryLabel, marginTop: 4 },
});
