import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Share, Pressable } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { estadoCuentaService } from '../services/estadoCuentaService';
import { MiGrupo } from '../types/grupos';
import { EstadoCuenta } from '../types/estadoCuenta';
import { Section, Row, Field, Button, Segmented } from '../components/IOS';
import { StatusBadge } from '../components/StatusBadge';
import { colors, type, formatMoney, softShadow } from '../theme/ios';
import { esFechaValida, rangoEsteMes, rangoMesPasado, rangoUltimos3Meses } from '../utils/fechas';

type Rango = 'Mes' | 'Anterior' | 'Trimestre' | 'Otro';

// NUEVO (estado de cuenta): el usuario elige un rango de fechas y uno o varios grupos,
// y obtiene sus cuotas, lo pagado y lo pendiente. Se puede compartir como texto.
export default function AccountStatementScreen() {
  const { grupoActivo } = useAuth();
  const [grupos, setGrupos] = useState<MiGrupo[]>([]);
  const [seleccionados, setSeleccionados] = useState<number[]>([]);
  const [rango, setRango] = useState<Rango>('Mes');
  const [desde, setDesde] = useState(rangoEsteMes().desde);
  const [hasta, setHasta] = useState(rangoEsteMes().hasta);
  const [estado, setEstado] = useState<EstadoCuenta | null>(null);
  const [generando, setGenerando] = useState(false);

  useFocusEffect(
    useCallback(() => {
      grupoService.misGrupos().then((lista) => {
        setGrupos(lista);
        // Por defecto se marca el grupo activo
        if (seleccionados.length === 0 && grupoActivo) setSeleccionados([grupoActivo.grupoId]);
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

  const generar = async () => {
    if (!esFechaValida(desde) || !esFechaValida(hasta))
      return Alert.alert('Validación', 'Las fechas deben tener el formato AAAA-MM-DD.');
    if (desde > hasta) return Alert.alert('Validación', 'La fecha inicial no puede ser mayor a la final.');
    if (seleccionados.length === 0) return Alert.alert('Validación', 'Selecciona al menos un grupo.');

    try {
      setGenerando(true);
      setEstado(await estadoCuentaService.generar(desde, hasta, seleccionados));
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.mensaje || 'No se pudo generar el estado de cuenta.');
    } finally {
      setGenerando(false);
    }
  };

  const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });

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
        <Field label="Desde" placeholder="AAAA-MM-DD" value={desde} onChangeText={(t) => { setDesde(t); setRango('Otro'); }} />
        <Field label="Hasta" placeholder="AAAA-MM-DD" value={hasta} onChangeText={(t) => { setHasta(t); setRango('Otro'); }} />
      </Section>

      <Section title="Grupos" footer="Puedes combinar varios grupos en un solo estado de cuenta.">
        {grupos.map((g) => (
          <Row
            key={g.grupoId}
            title={g.nombreGrupo}
            chevron={false}
            onPress={() => alternarGrupo(g.grupoId)}
            right={seleccionados.includes(g.grupoId) ? <Text style={styles.check}>✓</Text> : null}
          />
        ))}
      </Section>

      <View style={{ paddingHorizontal: 16, marginBottom: 28 }}>
        <Button title="Generar estado de cuenta" onPress={generar} loading={generando} />
      </View>

      {estado && (
        <>
          <View style={styles.resumen}>
            <Text style={styles.resumenLabel}>Total del periodo</Text>
            <Text style={styles.resumenTotal}>{formatMoney(estado.totalAsignado)}</Text>
            <View style={styles.resumenFila}>
              <View style={{ flex: 1 }}>
                <Text style={styles.resumenLabel}>Pagado</Text>
                <Text style={[styles.resumenValor, { color: colors.green }]}>{formatMoney(estado.totalPagado)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.resumenLabel}>Pendiente</Text>
                <Text style={[styles.resumenValor, { color: colors.red }]}>{formatMoney(estado.totalPendiente)}</Text>
              </View>
            </View>
          </View>

          {estado.grupos.map((g) => (
            <Section
              key={g.grupoId}
              title={g.nombreGrupo}
              footer={`Gasto total del grupo: ${formatMoney(g.totalGastosGrupo)} · Tu parte: ${formatMoney(g.totalAsignado)}`}
            >
              {g.movimientos.length === 0 ? (
                <Row title="Sin movimientos en este periodo" chevron={false} />
              ) : (
                g.movimientos.map((m) => (
                  <View key={m.gastoId} style={styles.mov}>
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

          <Pressable onPress={compartir} style={styles.compartir}>
            <Text style={styles.compartirTexto}>Compartir estado de cuenta</Text>
          </Pressable>
        </>
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground, paddingTop: 12 },
  check: { ...type.headline, color: colors.blue },
  resumen: { backgroundColor: colors.card, borderRadius: 16, padding: 20, marginHorizontal: 16, marginBottom: 24, ...softShadow },
  resumenLabel: { ...type.footnote, color: colors.secondaryLabel },
  resumenTotal: { fontSize: 34, fontWeight: '700', color: colors.label, marginTop: 2, fontVariant: ['tabular-nums'] },
  resumenFila: { flexDirection: 'row', marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  resumenValor: { ...type.headline, marginTop: 2, fontVariant: ['tabular-nums'] },
  mov: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, gap: 12 },
  movTitulo: { ...type.body, color: colors.label },
  movSub: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
  movMonto: { ...type.headline, color: colors.label, fontVariant: ['tabular-nums'] },
  compartir: { alignItems: 'center', paddingVertical: 12 },
  compartirTexto: { ...type.body, color: colors.blue },
});
