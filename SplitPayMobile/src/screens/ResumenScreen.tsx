import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Pressable } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { gastoService } from '../services/gastoService';
import { grupoService } from '../services/grupoService';
import { GastoResponse, GrupoResumen } from '../types/gastos';
import { Section, Row, Pressy, FadeIn, IconTile, Progress, Button, Field, Esqueleto, vibrar } from '../components/IOS';
import { FormScroll } from '../components/Teclado'; // NUEVO (mig3): el teclado no tapa los campos
import { AnilloPresupuesto } from '../components/AnilloPresupuesto';
import { colors, formatMoney, softShadow, type } from '../theme/ios';
import { resumenDelMes, nombreMes, parsearMonto } from '../utils/resumenMes';
import { conSigno, soloMonto } from '../utils/reparto';
import { useRefresco } from '../utils/refresco';
import { storage } from '../utils/storage';
import { avisar, confirmar, mensajeDeError } from '../utils/alerta';
import { EstadoVacio } from '../components/EstadoVacio';
import { Hoja, CampoHoja } from '../components/Hoja'; // NUEVO: el presupuesto se escribe en una hoja

// NUEVO (mig3): Resumen del mes.
// En qué se fue el dinero (por categoría), cómo vas contra el presupuesto y contra el mes pasado.
// Método simple: se usan los gastos que la app ya descarga y se agrupan aquí (utils/resumenMes.ts).

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export default function ResumenScreen() {
  const navigation = useNavigation<any>();
  const { user, grupoActivo, esAdmin, esPersonal } = useAuth();
  const hoy = new Date();
  const [periodo, setPeriodo] = useState({ anio: hoy.getFullYear(), mes: hoy.getMonth() });
  const [gastos, setGastos] = useState<GastoResponse[] | null>(null);
  const [grupo, setGrupo] = useState<GrupoResumen | null>(null);
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [errorCarga, setErrorCarga] = useState(false);

  const cargar = useCallback(async () => {
    if (!grupoActivo) return;
    try {
      const [lista, resumen] = await Promise.all([gastoService.listarGastos(), gastoService.obtenerResumenGrupo()]);
      setGastos(lista);
      setGrupo(resumen);
      setErrorCarga(false);
    } catch (error) {
      setErrorCarga(true);
    }
  }, [grupoActivo?.grupoId]);

  useFocusEffect(
    useCallback(() => {
      cargar();
      if (user) storage.set(`resumen_visto_${user.usuarioId}`, '1'); // para "Primeros pasos"
    }, [cargar, user?.usuarioId])
  );
  const refresco = useRefresco(cargar);

  const r = useMemo(
    () => (gastos && user ? resumenDelMes(gastos, periodo.anio, periodo.mes, user.usuarioId) : null),
    [gastos, periodo, user?.usuarioId]
  );

  const esMesActual = periodo.anio === hoy.getFullYear() && periodo.mes === hoy.getMonth();
  const mesAnterior = nombreMes(periodo.mes === 0 ? 11 : periodo.mes - 1);
  const presupuesto = grupo?.presupuestoMensual ?? null;

  const moverMes = (delta: number) => {
    const d = new Date(periodo.anio, periodo.mes + delta, 1);
    setPeriodo({ anio: d.getFullYear(), mes: d.getMonth() });
  };

  const guardarPresupuesto = async (monto: number | null) => {
    if (!grupoActivo) return;
    try {
      setGuardando(true);
      await grupoService.definirPresupuesto(grupoActivo.grupoId, monto);
      setGrupo((g) => (g ? { ...g, presupuestoMensual: monto } : g));
      vibrar(monto ? 'exito' : 'aviso');
      setEditando(false);
    } catch (error) {
      avisar('No se pudo guardar', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  const montoValido = parsearMonto(texto);

  return (
    <FormScroll
      style={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingBottom: 110 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl {...refresco} tintColor={colors.blue} />}
    >
      {/* Selector de mes */}
      <View style={styles.selector}>
        <Pressy onPress={() => moverMes(-1)} accessibilityLabel="Mes anterior">
          <Ionicons name="chevron-back" size={24} color={colors.blue} style={styles.flecha} />
        </Pressy>
        <Text style={styles.mes}>
          {mayuscula(nombreMes(periodo.mes))} {periodo.anio}
        </Text>
        <Pressy onPress={() => moverMes(1)} disabled={esMesActual} accessibilityLabel="Mes siguiente">
          <Ionicons name="chevron-forward" size={24} color={esMesActual ? colors.tertiaryLabel : colors.blue} style={styles.flecha} />
        </Pressy>
      </View>

      {errorCarga ? (
        <FadeIn style={[styles.tarjeta, styles.vacio, softShadow]}>
          <IconTile icon="cloud-offline" tint="gray" size={52} />
          <Text style={styles.vacioTitulo}>No se pudo cargar el resumen</Text>
          <Text style={styles.vacioTexto}>Revisa tu conexión e intenta de nuevo.</Text>
          <Button title="Intentar de nuevo" icon="refresh" onPress={cargar} />
        </FadeIn>
      ) : !r ? (
        <View style={[styles.tarjeta, softShadow, { gap: 12 }]}>
          <Esqueleto ancho="50%" alto={18} />
          <Esqueleto ancho="70%" alto={34} />
          <Esqueleto ancho="40%" alto={14} />
        </View>
      ) : r.cantidad === 0 ? (
        // Mes sin gastos: se dice qué hacer, sin barras ni comparaciones vacías
        <EstadoVacio
          icono="pie-chart"
          titulo={`Aún no hay gastos en ${nombreMes(periodo.mes)}`}
          texto={esMesActual ? 'Aquí verás el resumen cuando haya gastos.' : 'Ese mes no se anotó ningún gasto.'}
          accion={esMesActual ? { titulo: 'Anotar un gasto', onPress: () => navigation.navigate('CreateExpense', {}) } : undefined}
        />
      ) : (
        <>
          {/* Total del mes y, si hay presupuesto, el anillo */}
          <FadeIn style={[styles.tarjeta, softShadow]}>
            <Text style={styles.etiqueta}>{esPersonal ? 'Gastaste' : 'El grupo gastó'} en {nombreMes(periodo.mes)}</Text>
            <Text style={styles.total}>{formatMoney(r.total)}</Text>
            <Text style={styles.detalle}>
              {r.cantidad === 1 ? '1 gasto' : `${r.cantidad} gastos`}
            </Text>
            {!esPersonal ? (
              <View style={styles.detalleGrupo}>
                <Text style={styles.detalleGrupoEtiqueta}>Tu parte del mes</Text>
                <Text style={styles.detalleGrupoMonto}>{formatMoney(r.miParte)}</Text>
              </View>
            ) : null}

            {r.totalMesAnterior > 0 && r.total !== r.totalMesAnterior ? (
              <View style={styles.comparacion}>
                <Ionicons
                  name={r.total <= r.totalMesAnterior ? 'trending-down' : 'trending-up'}
                  size={16}
                  color={r.total <= r.totalMesAnterior ? colors.green : colors.orange}
                />
                <Text style={[styles.comparacionTexto, { color: r.total <= r.totalMesAnterior ? colors.green : colors.orange }]}>
                  {r.total <= r.totalMesAnterior
                    ? `${formatMoney(r.totalMesAnterior - r.total)} menos que en ${mesAnterior}`
                    : `${formatMoney(r.total - r.totalMesAnterior)} más que en ${mesAnterior}`}
                </Text>
              </View>
            ) : null}

            {/* El presupuesto es del mes en curso: en meses pasados no se compara */}
            {esPersonal && esMesActual && presupuesto ? (
              <View style={styles.anillo}>
                <AnilloPresupuesto gastado={r.total} presupuesto={presupuesto} />
                <Text style={styles.restante}>
                  {r.total <= presupuesto
                    ? `Te quedan ${formatMoney(presupuesto - r.total)} este mes`
                    : `Te pasaste por ${formatMoney(r.total - presupuesto)}`}
                </Text>
              </View>
            ) : null}
          </FadeIn>

          {/* En qué se fue el dinero */}
          <Section title="Por categoría" index={1}>
            {r.categorias.map((c) => (
              <View key={c.nombre} style={styles.categoria}>
                <IconTile icon={c.icon} tint={c.tint} />
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={styles.categoriaFila}>
                    <Text style={styles.categoriaNombre} numberOfLines={1}>
                      {c.nombre}
                    </Text>
                    <Text style={styles.categoriaMonto}>{formatMoney(c.monto)}</Text>
                  </View>
                  <View style={styles.categoriaFila}>
                    <View style={{ flex: 1 }}>
                      <Progress value={c.porcentaje / 100} />
                    </View>
                    <Text style={styles.categoriaPorcentaje}>{c.porcentaje} %</Text>
                  </View>
                </View>
              </View>
            ))}
          </Section>

          {/* CAMBIO: sin «Movimientos del mes» (ya están en Gastos); el gasto más grande también en grupos */}
          {r.mayor ? (
            <Section title={esPersonal ? "Tu gasto más grande" : "El gasto más grande"} index={2}>
              <Row
                title={r.mayor.concepto}
                subtitle={new Date(r.mayor.fechaGasto).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}
                value={formatMoney(r.mayor.montoTotal)}
                onPress={() => navigation.navigate('ExpenseDetail', { gastoId: r.mayor!.gastoId })}
              />
            </Section>
          ) : null}
        </>
      )}

      {/* Presupuesto: solo el admin lo define (en "Mis gastos" siempre eres admin) */}
      {esPersonal && esAdmin && r ? (
        <Section
          title="Presupuesto mensual"
          index={3}
          footer={
            editando
              ? undefined
              : esPersonal
              ? 'Te avisamos cuando llegues al 80 % y si te pasas.'
              : 'Es el mismo para todo el grupo. Se avisa al llegar al 80 % y si se pasan.'
          }
        >
          {/* CAMBIO: el monto se escribe en una hoja que sube; el bote de basura lo quita */}
          <Row
            icon="flag"
            tint="blue"
            title={presupuesto ? 'Presupuesto del mes' : 'Define un presupuesto'}
            onPress={() => {
              setTexto(presupuesto ? String(presupuesto) : '');
              setEditando(true);
            }}
            chevron={!presupuesto}
            right={
              presupuesto ? (
                <View style={styles.presupuestoDerecha}>
                  <Text style={styles.presupuestoMonto}>{formatMoney(presupuesto)}</Text>
                  <Pressable
                    onPress={async () => {
                      if (await confirmar('¿Quitar el presupuesto?', 'Ya no se mostrará el anillo ni los avisos del 80 %.', 'Quitar', true))
                        guardarPresupuesto(null);
                    }}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Quitar presupuesto"
                    style={({ pressed }) => [styles.quitar, pressed && { opacity: 0.5 }]}
                  >
                    <Ionicons name="trash-outline" size={19} color={colors.red} />
                  </Pressable>
                </View>
              ) : undefined
            }
          />
        </Section>
      ) : null}
      <Hoja visible={editando} titulo={presupuesto ? 'Cambiar presupuesto' : 'Presupuesto del mes'} onCerrar={() => setEditando(false)}>
        <Text style={styles.hojaTexto}>¿Cuánto quieres gastar como máximo este mes? Te avisamos al llegar al 80 %.</Text>
        <CampoHoja
          etiqueta="$0.00"
          value={conSigno(texto)}
          onChangeText={(t) => setTexto(soloMonto(t))}
          keyboardType="decimal-pad"
          autoFocus
          returnKeyType="done"
          onSubmitEditing={() => montoValido && guardarPresupuesto(montoValido)}
        />
        <Button title="Guardar" disabled={!montoValido} loading={guardando} onPress={() => montoValido && guardarPresupuesto(montoValido)} />
      </Hoja>
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  presupuestoDerecha: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  presupuestoMonto: { ...type.body, color: colors.secondaryLabel, fontVariant: ['tabular-nums'] },
  quitar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.red + '1A' },
  hojaTexto: { ...type.subhead, color: colors.secondaryLabel, lineHeight: 20 },
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  selector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, marginTop: 4, marginBottom: 12 },
  flecha: { padding: 8 },
  mes: { ...type.headline, color: colors.label },
  tarjeta: {
    marginHorizontal: 16,
    marginBottom: 22,
    padding: 18,
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  etiqueta: { ...type.subhead, color: colors.secondaryLabel, fontWeight: '600' },
  total: { fontSize: 38, fontWeight: '800', letterSpacing: -1, color: colors.label, marginTop: 4, fontVariant: ['tabular-nums'] },
  detalle: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
  detalleGrupo: { marginTop: 18, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  detalleGrupoEtiqueta: { ...type.subhead, color: colors.secondaryLabel },
  detalleGrupoMonto: { ...type.headline, color: colors.label, fontVariant: ['tabular-nums'] },
  comparacion: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  comparacionTexto: { ...type.footnote, fontWeight: '600' },
  anillo: { alignItems: 'center', marginTop: 22, gap: 12 },
  restante: { ...type.subhead, color: colors.secondaryLabel },
  vacio: { alignItems: 'center', gap: 10, paddingVertical: 28 },
  vacioTitulo: { ...type.headline, color: colors.label, textAlign: 'center', marginTop: 4 },
  vacioTexto: { ...type.subhead, color: colors.secondaryLabel, textAlign: 'center', marginBottom: 6 },
  categoria: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  categoriaFila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  categoriaNombre: { ...type.body, color: colors.label, flex: 1 },
  categoriaMonto: { ...type.body, color: colors.label, fontWeight: '600', fontVariant: ['tabular-nums'] },
  categoriaPorcentaje: { ...type.footnote, color: colors.secondaryLabel, width: 40, textAlign: 'right', fontVariant: ['tabular-nums'] },
  botones: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
});
