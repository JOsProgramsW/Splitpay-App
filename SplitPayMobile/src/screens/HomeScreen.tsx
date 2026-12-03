import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { gastoService } from '../services/gastoService';
import { cuotaService } from '../services/cuotaService';
import { GastoResponse, GrupoResumen } from '../types/gastos';
import { ExpenseCard } from '../components/ExpenseCard';
import { Section, Row, Pressy, FadeIn, IconTile, Avatar, Progress, IconName, Button } from '../components/IOS';
import { useEsAncho } from '../utils/pantalla';
import { colors, TintName, type, formatMoney, raisedShadow, softShadow } from '../theme/ios';
import { confirmar } from '../utils/alerta';
import { grupoService } from '../services/grupoService';
import { nombreRol, plural } from '../utils/textos';

// CAMBIO (iOS v2): encabezado con avatar y fecha, tarjeta principal oscura (estilo Wallet),
// accesos rápidos en cuadrícula con iconos de sistema y entradas animadas.
// CAMBIO (mig2, frontend): rol en español, textos en singular/plural, la sección de grupos dice qué
// se puede hacer ahí, y el avatar ya no cierra la sesión por sorpresa (queda el botón de abajo).
export default function HomeScreen() {
  const { user, grupoActivo, esAdmin, signOut } = useAuth();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const esAncho = useEsAncho(); // en PC los accesos van en 4 columnas

  const [resumen, setResumen] = useState<GrupoResumen | null>(null);
  const [ultimosGastos, setUltimosGastos] = useState<GastoResponse[]>([]);
  const [totalGastos, setTotalGastos] = useState(0);
  const [porAprobar, setPorAprobar] = useState(0); // NUEVO: pagos reportados que el admin debe revisar
  const [totalGrupos, setTotalGrupos] = useState(0); // NUEVO (mig2): para la fila "Mis grupos"
  const [cargando, setCargando] = useState(true);

  const cargarDashboard = async () => {
    if (!grupoActivo) return setCargando(false); // cuenta sin grupo: no hay nada que cargar
    try {
      setCargando(true);
      const [datosResumen, listaGastos] = await Promise.all([gastoService.obtenerResumenGrupo(), gastoService.listarGastos()]);
      setResumen(datosResumen);
      setUltimosGastos(listaGastos.slice(0, 3));
      setTotalGastos(listaGastos.length);
      // CAMBIO (pagos mixtos): cualquier miembro puede tener pagos por aprobar (si pagó una cuenta)
      setPorAprobar((await cuotaService.listarPorAprobar()).length);
      setTotalGrupos((await grupoService.misGrupos()).length);
    } catch (error) {
      console.error('Error al cargar dashboard:', error);
    } finally {
      setCargando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargarDashboard();
    }, [grupoActivo?.grupoId, esAdmin])
  );

  const confirmarCerrarSesion = async () => {
    if (await confirmar('Cerrar sesión', '¿Seguro que quieres salir?', 'Cerrar sesión', true)) signOut();
  };

  const porRecaudar = resumen?.totalPorRecaudarGrupo ?? 0;
  const recaudado = resumen?.totalRecaudadoGrupo ?? 0;
  const avance = porRecaudar + recaudado > 0 ? recaudado / (porRecaudar + recaudado) : 0;
  const deuda = resumen?.deudaPendienteIndividual ?? 0;
  const hoy = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });

  const acciones: { icon: IconName; tint: TintName; titulo: string; sub: string; ir: () => void; soloAdmin?: boolean }[] = [
    { icon: 'list', tint: 'blue', titulo: 'Gastos', sub: plural(totalGastos, 'registrado'), ir: () => navigation.navigate('ExpensesList') },
    {
      icon: 'add',
      tint: 'green',
      titulo: 'Nuevo gasto',
      sub: 'Dividir en partes',
      ir: () => navigation.navigate('CreateExpense', { totalMiembros: resumen?.totalMiembros ?? 1 }),
      soloAdmin: true,
    },
    { icon: 'repeat', tint: 'orange', titulo: 'Periódicos', sub: 'Renta, luz, internet', ir: () => navigation.navigate('Recurring') },
    { icon: 'document-text', tint: 'teal', titulo: 'Estado de cuenta', sub: 'Por fechas y grupos', ir: () => navigation.navigate('Statement') },
  ];
  const visibles = acciones.filter((a) => !a.soloAdmin || esAdmin);

  // NUEVO: cuenta recién creada sin grupo → bienvenida para crear uno o unirse con código
  if (!grupoActivo) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30 }}>
        <FadeIn style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.fecha}>{hoy.toUpperCase()}</Text>
            <Text style={styles.saludo}>Hola, {user?.nombreCompleto?.split(' ')[0]}</Text>
          </View>
          <Avatar nombre={user?.nombreCompleto ?? '?'} size={42} tint="blue" />
        </FadeIn>

        <FadeIn index={1} style={[styles.bienvenida, softShadow]}>
          <IconTile icon="people" tint="blue" size={56} />
          <Text style={styles.bienvenidaTitulo}>Arma tu primer grupo</Text>
          <Text style={styles.bienvenidaTexto}>
            Un grupo es con quien compartes gastos: tu depa, el viaje o la cena del viernes. Créalo e invita con un código, o
            únete al de alguien más.
          </Text>
          <View style={styles.bienvenidaBotones}>
            <Button title="Crear un grupo" icon="add" onPress={() => navigation.navigate('Groups')} />
            <Button title="Tengo un código" variant="gray" icon="enter-outline" onPress={() => navigation.navigate('Groups')} />
          </View>
        </FadeIn>

        <Section index={2}>
          <Row title="Cerrar sesión" destructive chevron={false} onPress={confirmarCerrarSesion} />
        </Section>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30 }}
      refreshControl={<RefreshControl refreshing={cargando && !!resumen} onRefresh={cargarDashboard} tintColor={colors.blue} />}
    >
      {/* Encabezado */}
      <FadeIn style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.fecha}>{hoy.toUpperCase()}</Text>
          <Text style={styles.saludo}>Hola, {user?.nombreCompleto?.split(' ')[0]}</Text>
        </View>
        <Avatar nombre={user?.nombreCompleto ?? '?'} size={42} tint="blue" />
      </FadeIn>

      {/* Tarjeta principal */}
      <FadeIn index={1}>
        <Pressy onPress={() => navigation.navigate('Groups')} escala={0.98} style={[styles.heroWrap, raisedShadow]}>
          <View style={styles.hero}>
            {/* brillo natural muy tenue en la parte superior */}
            <LinearGradient colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']} style={StyleSheet.absoluteFill} pointerEvents="none" />

            <View style={styles.heroTop}>
              <View style={styles.grupoPill}>
                <Ionicons name="people" size={14} color="#FFFFFF" />
                <Text style={styles.grupoPillText} numberOfLines={1}>
                  {grupoActivo?.nombreGrupo ?? 'Sin grupo'}
                </Text>
                <Ionicons name="chevron-down" size={13} color="rgba(255,255,255,0.7)" />
              </View>
              <Text style={styles.heroRol}>{nombreRol(grupoActivo?.rol)}</Text>
            </View>

            <Text style={styles.heroLabel}>Tu deuda pendiente</Text>
            <Text style={styles.heroMonto}>{formatMoney(deuda)}</Text>
            {deuda === 0 ? (
              <View style={styles.alCorriente}>
                <Ionicons name="checkmark-circle" size={16} color={colors.green} />
                <Text style={[styles.heroSub, { color: colors.green, marginTop: 0 }]}>Estás al corriente</Text>
              </View>
            ) : (
              <Text style={styles.heroSub}>Lo que te falta pagar en este grupo</Text>
            )}

            {esAdmin ? (
              <View style={styles.heroStats}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                  <View>
                    <Text style={styles.statLabel}>Recaudado</Text>
                    <Text style={styles.statValor}>{formatMoney(recaudado)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.statLabel}>Por recaudar</Text>
                    <Text style={styles.statValor}>{formatMoney(porRecaudar)}</Text>
                  </View>
                </View>
                <Progress value={avance} color={colors.green} track="rgba(255,255,255,0.14)" height={6} />
              </View>
            ) : null}
          </View>
        </Pressy>
      </FadeIn>

      {/* Accesos rápidos */}
      <View style={styles.grid}>
        {visibles.map((a, i) => (
          <FadeIn key={a.titulo} index={i + 2} style={[styles.tileWrap, esAncho && { width: '25%' }]}>
            <Pressy onPress={a.ir} style={styles.tileCard}>
              <IconTile icon={a.icon} tint={a.tint} size={34} />
              <Text style={styles.tileTitulo} numberOfLines={1}>
                {a.titulo}
              </Text>
              <Text style={styles.tileSub} numberOfLines={1}>
                {a.sub}
              </Text>
            </Pressy>
          </FadeIn>
        ))}
      </View>

      {esAdmin || porAprobar > 0 ? (
        <Section index={6} footer={porAprobar > 0 ? 'Miembros que marcaron su cuota como pagada.' : undefined}>
          <Row
            icon="checkmark-done"
            tint={porAprobar > 0 ? 'orange' : 'green'}
            title="Pagos por aprobar"
            subtitle={porAprobar > 0 ? undefined : 'Todo revisado'}
            value={porAprobar > 0 ? String(porAprobar) : undefined}
            valueColor={colors.orange}
            onPress={() => navigation.navigate('Approvals')}
          />
        </Section>
      ) : null}

      <Section title="Grupo" index={6}>
        <Row
          left={<Avatar nombre={grupoActivo?.nombreGrupo ?? '?'} size={36} />}
          title="Miembros e invitación"
          subtitle={`${plural(resumen?.totalMiembros ?? 0, 'miembro')} · código ${grupoActivo?.codigoInvitacion}`}
          onPress={() => navigation.navigate('Groups')}
        />
        <Row
          icon="swap-horizontal"
          tint="indigo"
          title="Mis grupos"
          subtitle={totalGrupos > 1 ? 'Cambiar de grupo, crear uno o unirte' : 'Crear otro grupo o unirte a uno'}
          value={totalGrupos > 0 ? String(totalGrupos) : undefined}
          onPress={() => navigation.navigate('Groups')}
        />
      </Section>

      <Section
        title="Últimos movimientos"
        index={7}
        footer={ultimosGastos.length === 0 ? 'Aún no hay gastos registrados en el grupo.' : undefined}
      >
        {ultimosGastos.map((g) => (
          <Pressy key={g.gastoId} onPress={() => navigation.navigate('ExpenseDetail', { gastoId: g.gastoId })} escala={0.985}>
            <ExpenseCard gasto={g} />
          </Pressy>
        ))}
      </Section>

      <Section index={8}>
        <Row title="Cerrar sesión" destructive chevron={false} onPress={confirmarCerrarSesion} />
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 16 },
  fecha: { fontSize: 13, fontWeight: '600', color: colors.secondaryLabel, letterSpacing: 0.3 },
  saludo: { ...type.largeTitle, color: colors.label, marginTop: 2 },

  heroWrap: { marginHorizontal: 16, marginBottom: 18, borderRadius: 24 },
  // Tarjeta oscura sólida (como las tarjetas de Wallet) con borde fino para que se vea definida
  hero: { borderRadius: 24, padding: 20, overflow: 'hidden', backgroundColor: '#1C1C1E', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  alCorriente: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  grupoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    maxWidth: '75%',
  },
  grupoPillText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  heroRol: { color: 'rgba(255,255,255,0.6)', fontWeight: '600', fontSize: 13 },
  heroLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 15, fontWeight: '500' },
  heroMonto: { color: '#FFFFFF', fontSize: 44, fontWeight: '800', letterSpacing: -1.2, marginTop: 2, fontVariant: ['tabular-nums'] },
  heroSub: { color: 'rgba(255,255,255,0.6)', fontSize: 14, fontWeight: '500', marginTop: 2 },
  heroStats: {
    marginTop: 18,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  statLabel: { color: 'rgba(255,255,255,0.55)', fontSize: 12, fontWeight: '600' },
  statValor: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', marginTop: 1, fontVariant: ['tabular-nums'] },

  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 11, marginBottom: 14 },
  tileWrap: { width: '50%', padding: 5 },
  tileCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 14,
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...softShadow,
  },
  tileTitulo: { ...type.headline, color: colors.label, marginTop: 8 },
  bienvenida: {
    marginHorizontal: 16,
    marginBottom: 26,
    padding: 24,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  bienvenidaTitulo: { ...type.title2, color: colors.label, marginTop: 16, textAlign: 'center' },
  bienvenidaTexto: { ...type.subhead, color: colors.secondaryLabel, textAlign: 'center', marginTop: 6, lineHeight: 21 },
  bienvenidaBotones: { alignSelf: 'stretch', gap: 10, marginTop: 22 },
  tileSub: { ...type.footnote, color: colors.secondaryLabel },
});
