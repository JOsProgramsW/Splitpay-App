import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Alert } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { gastoService } from '../services/gastoService';
import { GastoResponse, GrupoResumen } from '../types/gastos';
import { ExpenseCard } from '../components/ExpenseCard';
import { Section, Row } from '../components/IOS';
import { colors, type, formatMoney, softShadow } from '../theme/ios';

// CAMBIO (iOS + multigrupo): tarjeta de saldo, selector de grupo activo y menú de acciones en lista agrupada.
export default function HomeScreen() {
  const { user, grupoActivo, esAdmin, signOut } = useAuth();
  const navigation = useNavigation<any>();

  const [resumen, setResumen] = useState<GrupoResumen | null>(null);
  const [ultimosGastos, setUltimosGastos] = useState<GastoResponse[]>([]);
  const [cargando, setCargando] = useState(true);

  const cargarDashboard = async () => {
    try {
      setCargando(true);
      const [datosResumen, listaGastos] = await Promise.all([
        gastoService.obtenerResumenGrupo(),
        gastoService.listarGastos(),
      ]);
      setResumen(datosResumen);
      setUltimosGastos(listaGastos.slice(0, 3));
    } catch (error) {
      console.error('Error al cargar dashboard:', error);
    } finally {
      setCargando(false);
    }
  };

  // Se recarga al volver a la pantalla y cuando cambia el grupo activo
  useFocusEffect(
    useCallback(() => {
      cargarDashboard();
    }, [grupoActivo?.grupoId])
  );

  const confirmarCerrarSesion = () =>
    Alert.alert('Cerrar sesión', '¿Seguro que quieres salir?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: signOut },
    ]);

  return (
    <ScrollView
      style={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargarDashboard} />}
    >
      <Text style={styles.saludo}>Hola, {user?.nombreCompleto?.split(' ')[0]}</Text>

      {/* Selector de grupo (multigrupo) */}
      <Section>
        <Row
          icon="👥"
          iconBg={colors.indigo}
          title={grupoActivo?.nombreGrupo ?? 'Sin grupo'}
          subtitle={`${grupoActivo?.rol ?? ''} · Código ${grupoActivo?.codigoInvitacion ?? ''} · ${resumen?.totalMiembros ?? 0} miembros`}
          onPress={() => navigation.navigate('Groups')}
        />
      </Section>

      {/* Tarjeta de saldo */}
      <View style={styles.cardBalance}>
        <Text style={styles.balanceLabel}>Tu deuda pendiente</Text>
        <Text style={styles.balanceMonto}>{formatMoney(resumen?.deudaPendienteIndividual ?? 0)}</Text>
        {esAdmin && (
          <View style={styles.adminRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.adminLabel}>Por recaudar</Text>
              <Text style={styles.adminValor}>{formatMoney(resumen?.totalPorRecaudarGrupo ?? 0)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.adminLabel}>Recaudado</Text>
              <Text style={[styles.adminValor, { color: colors.green }]}>
                {formatMoney(resumen?.totalRecaudadoGrupo ?? 0)}
              </Text>
            </View>
          </View>
        )}
      </View>

      <Section title="Acciones">
        <Row icon="≡" iconBg={colors.blue} title="Gastos del grupo" onPress={() => navigation.navigate('ExpensesList')} />
        {esAdmin ? (
          <Row
            icon="+"
            iconBg={colors.green}
            title="Nuevo gasto"
            onPress={() => navigation.navigate('CreateExpense', { totalMiembros: resumen?.totalMiembros ?? 1 })}
          />
        ) : null}
        <Row icon="↻" iconBg={colors.orange} title="Pagos periódicos" onPress={() => navigation.navigate('Recurring')} />
        <Row icon="📄" iconBg={colors.teal} title="Estado de cuenta" onPress={() => navigation.navigate('Statement')} />
        <Row icon="⇄" iconBg={colors.indigo} title="Mis grupos" onPress={() => navigation.navigate('Groups')} />
      </Section>

      <Section title="Últimos movimientos" footer={ultimosGastos.length === 0 ? 'Aún no hay gastos registrados en el grupo.' : undefined}>
        {ultimosGastos.map((g) => (
          <ExpenseCard key={g.gastoId} gasto={g} />
        ))}
      </Section>

      <Section>
        <Row title="Cerrar sesión" destructive chevron={false} onPress={confirmarCerrarSesion} />
      </Section>
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  saludo: { ...type.title3, color: colors.secondaryLabel, marginHorizontal: 20, marginTop: 8, marginBottom: 12 },
  cardBalance: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 24,
    ...softShadow,
  },
  balanceLabel: { ...type.subhead, color: colors.secondaryLabel },
  balanceMonto: { fontSize: 40, fontWeight: '700', color: colors.label, marginTop: 4, fontVariant: ['tabular-nums'] },
  adminRow: {
    flexDirection: 'row',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
  },
  adminLabel: { ...type.footnote, color: colors.secondaryLabel },
  adminValor: { ...type.headline, color: colors.blue, marginTop: 2, fontVariant: ['tabular-nums'] },
});
