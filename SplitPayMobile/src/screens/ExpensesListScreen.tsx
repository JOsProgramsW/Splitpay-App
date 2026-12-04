import { useRefresco } from '../utils/refresco';
import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { gastoService } from '../services/gastoService';
import { GastoResponse } from '../types/gastos';
import { ExpenseCard } from '../components/ExpenseCard';
import { Section, Segmented, FadeIn, IconTile, Pressy, Esqueleto, Progress, Button } from '../components/IOS';
import { colors, type, formatMoney, softShadow } from '../theme/ios';
import { useAuth } from '../context/AuthContext';

// CAMBIO (iOS): filtros con control segmentado y lista agrupada.
// CAMBIO (iOS v2): entrada animada y estado vacío ilustrado.
// CAMBIO (mig2): el filtro dice "Por cobrar" (gastos que aún no pagan todos) y el texto vacío ya no confunde
// las cuotas del grupo con las tuyas.
// CAMBIO (mig2): resumen del grupo arriba (total, lo cobrado y lo que falta) y bloques que respiran al cargar.
export default function ExpensesListScreen() {
  const navigation = useNavigation<any>();
  const { esPersonal, esAdmin } = useAuth(); // NUEVO (mig2): en "Mis gastos" no hay nada "por cobrar"
  const [gastos, setGastos] = useState<GastoResponse[]>([]);
  const [filtro, setFiltro] = useState<'Todos' | 'Por cobrar'>('Todos');
  const [cargando, setCargando] = useState(true);

  const cargarGastos = async () => {
    try {
      setCargando(true);
      const data = await gastoService.listarGastos(filtro === 'Por cobrar' ? 'Pendientes' : 'Todos'); // la API usa "Pendientes"
      setGastos(data);
    } catch (error) {
      console.error('Error al cargar gastos:', error);
    } finally {
      setCargando(false);
    }
  };
  const refresco = useRefresco(cargarGastos); // NUEVO (mig2): ya no se activa solo al volver a la pantalla

  useFocusEffect(
    useCallback(() => {
      cargarGastos();
    }, [filtro])
  );

  // NUEVO (mig2): resumen de lo que se ve en la lista
  const total = gastos.reduce((s, g) => s + g.montoTotal, 0);
  const cobrado = gastos.reduce((s, g) => s + g.cuotas.filter((c) => c.estadoPago === 'Pagado').reduce((t, c) => t + c.montoAsignado, 0), 0);
  const liquidados = gastos.filter((g) => g.totalCuotas > 0 && g.cuotasPagadas === g.totalCuotas).length;

  return (
    <ScrollView
      style={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl {...refresco} tintColor={colors.blue} />}
    >
      {!esPersonal ? (
        <View style={styles.filtros}>
          <Segmented options={['Todos', 'Por cobrar'] as const} value={filtro} onChange={setFiltro} />
        </View>
      ) : (
        <View style={{ height: 12 }} />
      )}

      {cargando && gastos.length === 0 ? (
        <View style={{ marginHorizontal: 16, gap: 10 }}>
          <Esqueleto alto={110} redondeo={16} />
          <Esqueleto alto={64} redondeo={12} />
          <Esqueleto alto={64} redondeo={12} />
        </View>
      ) : gastos.length === 0 ? (
        <FadeIn style={styles.vacioBox}>
          <IconTile icon={filtro === 'Por cobrar' ? 'checkmark' : 'receipt'} tint={filtro === 'Por cobrar' ? 'blue' : 'gray'} size={60} />
          <Text style={styles.vacioTitulo}>{filtro === 'Por cobrar' ? 'Todo liquidado' : 'Sin gastos todavía'}</Text>
          <Text style={styles.vacio}>
            {filtro === 'Por cobrar'
              ? 'Todos los gastos del grupo ya están pagados.'
              : esAdmin
                ? 'Anota el primero y aparecerá aquí.'
                : 'Cuando se registre un gasto aparecerá aquí.'}
          </Text>
          {/* NUEVO (mig3): la pantalla vacía lleva directo a la acción */}
          {filtro === 'Todos' && esAdmin ? (
            <Button title="Anotar un gasto" onPress={() => navigation.navigate('CreateExpense', {})} style={{ alignSelf: 'stretch', marginTop: 20 }} />
          ) : null}
        </FadeIn>
      ) : (
        <>
        <FadeIn style={[styles.resumen, softShadow]}>
          <Text style={styles.resumenEtiqueta}>
            {esPersonal ? 'Total gastado' : filtro === 'Por cobrar' ? 'Por cobrar en estos gastos' : 'Total del grupo'}
          </Text>
          <Text style={styles.resumenMonto}>{formatMoney(filtro === 'Por cobrar' ? total - cobrado : total)}</Text>
          {esPersonal ? (
            <Text style={styles.resumenDato}>
              {gastos.length} {gastos.length === 1 ? 'gasto' : 'gastos'} · promedio {formatMoney(total / gastos.length)}
            </Text>
          ) : (
          <>
          <Progress value={total ? cobrado / total : 0} />
          <View style={styles.resumenFila}>
            <Text style={styles.resumenDato}>Cobrado {formatMoney(cobrado)}</Text>
            <Text style={styles.resumenDato}>
              {liquidados} de {gastos.length} liquidados
            </Text>
          </View>
          </>
          )}
        </FadeIn>
        <Section
          index={1}
          footer={
            filtro === 'Por cobrar'
              ? `${gastos.length} ${gastos.length === 1 ? 'gasto que alguien no ha pagado' : 'gastos que alguien no ha pagado'}. Toca uno para ver quién falta.`
              : esPersonal
                ? 'Toca un gasto para ver su detalle.'
                : `${gastos.length} ${gastos.length === 1 ? 'gasto' : 'gastos'}. Toca uno para ver las cuotas.`
          }
        >
          {gastos.map((g) => (
            // NUEVO: al tocar un gasto se abre su detalle (cuotas y pagos)
            <Pressy key={g.gastoId} onPress={() => navigation.navigate('ExpenseDetail', { gastoId: g.gastoId })} escala={0.985} atenuar>
              <ExpenseCard gasto={g} />
            </Pressy>
          ))}
        </Section>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  filtros: { marginHorizontal: 16, marginVertical: 12 },
  vacioBox: { alignItems: 'center', marginTop: 60, paddingHorizontal: 40 },
  vacioTitulo: { ...type.title3, color: colors.label, marginTop: 16 },
  vacio: { ...type.subhead, textAlign: 'center', color: colors.secondaryLabel, marginTop: 4 },
  resumen: {
    marginHorizontal: 16,
    marginBottom: 22,
    padding: 16,
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  resumenEtiqueta: { ...type.footnote, color: colors.secondaryLabel, fontWeight: '600' },
  resumenMonto: { fontSize: 30, fontWeight: '800', letterSpacing: -0.8, color: colors.label, fontVariant: ['tabular-nums'] },
  resumenFila: { flexDirection: 'row', justifyContent: 'space-between' },
  resumenDato: { ...type.footnote, color: colors.secondaryLabel },
});
