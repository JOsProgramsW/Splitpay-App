import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { gastoService } from '../services/gastoService';
import { useAuth } from '../context/AuthContext';
import { MiembroGrupo } from '../types/gastos';
import { Section, Field, Button, IconTile, Row, Avatar, ExitoCheck, vibrar } from '../components/IOS';
import { FormScroll } from '../components/Teclado'; // NUEVO (mig3): el teclado no tapa los campos
import { iconoDeGasto } from '../utils/iconos';
import { gastadoEnMes, nombreMes, umbralCruzado } from '../utils/resumenMes';
import { colors, type, formatMoney } from '../theme/ios';
import { avisar, mensajeDeError } from '../utils/alerta';

type Props = NativeStackScreenProps<any, 'CreateExpense'>;

// Palomita azul de iOS para la opción elegida
const Palomita = ({ visible }: { visible: boolean }) => (
  <Ionicons name="checkmark" size={20} color={visible ? colors.blue : 'transparent'} />
);

// CAMBIO (iOS): formulario agrupado; la lógica de guardado es la misma.
// NUEVO (pagos mixtos): filas "Pagó" y "Entre" dentro del mismo formulario.
//   - Pagó: "El grupo" (como antes, lo cobra el admin) o un miembro que pagó la cuenta.
//   - Entre: todos los miembros o solo algunos.
//   Al tocar una fila se abre su lista de opciones debajo, como en Ajustes de iOS.
export default function CreateExpenseScreen({ navigation, route }: Props) {
  const { user, esPersonal } = useAuth(); // NUEVO (mig2): en "Mis gastos" no hay a quién dividir
  const totalMiembros: number = route.params?.totalMiembros || 1;

  const [concepto, setConcepto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [montoTotal, setMontoTotal] = useState('');
  const [guardando, setGuardando] = useState(false);
  // NUEVO (mig3): palomita al guardar y, si se cruzó el presupuesto, el aviso que va después
  const [exito, setExito] = useState<{ texto: string; aviso: string | null } | null>(null);

  // NUEVO (pagos mixtos)
  const [miembros, setMiembros] = useState<MiembroGrupo[]>([]);
  const [pagadoPorId, setPagadoPorId] = useState<number | null>(null); // null = el grupo
  const [participantes, setParticipantes] = useState<number[]>([]);
  const [abierto, setAbierto] = useState<'pago' | 'entre' | null>(null);

  useEffect(() => {
    gastoService
      .obtenerResumenGrupo()
      .then((r) => {
        setMiembros(r.miembros);
        setParticipantes(r.miembros.map((m) => m.usuarioId)); // al inicio: entre todos
      })
      .catch(() => {}); // si falla, el gasto se divide entre todos como antes
  }, []);

  const nombre = (id: number) => {
    const m = miembros.find((x) => x.usuarioId === id);
    if (!m) return 'Usuario';
    return id === user?.usuarioId ? `${m.nombreCompleto} (tú)` : m.nombreCompleto;
  };

  const entreTodos = miembros.length === 0 || participantes.length === miembros.length;
  const cuantos = miembros.length === 0 ? totalMiembros : participantes.length;

  const montoNumerico = parseFloat(montoTotal) || 0;
  const cuotaEstimada = cuantos > 0 ? montoNumerico / cuantos : 0;

  // Marca o desmarca a alguien en "Entre" (siempre debe quedar al menos uno)
  const alternarParticipante = (id: number) => {
    if (participantes.includes(id)) {
      if (participantes.length === 1) return;
      setParticipantes(participantes.filter((x) => x !== id));
    } else {
      setParticipantes([...participantes, id]);
    }
  };

  // NUEVO (mig3): ¿con este gasto se llegó al 80 % o se pasó del presupuesto del mes? Regresa el aviso o null.
  const avisoPresupuesto = async (monto: number): Promise<string | null> => {
    try {
      const [lista, resumen] = await Promise.all([gastoService.listarGastos(), gastoService.obtenerResumenGrupo()]);
      const hoy = new Date();
      const despues = gastadoEnMes(lista, hoy.getFullYear(), hoy.getMonth());
      const presupuesto = resumen.presupuestoMensual ?? null;
      const umbral = umbralCruzado(despues - monto, despues, presupuesto);
      if (!umbral || !presupuesto) return null;
      const porcentaje = Math.floor((despues / presupuesto) * 100); // igual que el anillo
      const quien = esPersonal ? 'Llevas' : 'El grupo lleva';
      const mes = nombreMes(hoy.getMonth());
      if (umbral === 80) return `${quien} ${porcentaje} % del presupuesto de ${mes}.`;
      return despues > presupuesto
        ? `Con este gasto se pasó el presupuesto de ${mes} por ${formatMoney(despues - presupuesto)}.`
        : `Con este gasto se llegó justo al presupuesto de ${mes}.`;
    } catch {
      return null; // si no se puede revisar, no se interrumpe al usuario
    }
  };

  const handleGuardar = async () => {
    if (!concepto.trim()) {
      avisar('Validación', 'Ingresa el concepto del gasto.');
      return;
    }
    if (montoNumerico <= 0) {
      avisar('Validación', 'El monto total debe ser mayor a $0.00.');
      return;
    }

    try {
      setGuardando(true);
      await gastoService.crearGasto({
        concepto: concepto.trim(),
        descripcion: descripcion.trim() || undefined,
        montoTotal: montoNumerico,
        pagadoPorId: pagadoPorId ?? undefined,
        participantesIds: entreTodos ? undefined : participantes,
      });
      // NUEVO (mig3): si se cruzó el 80 % o el 100 % del presupuesto, eso es lo que se avisa
      const aviso = await avisoPresupuesto(montoNumerico);
      vibrar('exito');
      // CAMBIO (mig3): en lugar del aviso "Listo", una palomita animada con el mismo texto
      setExito({
        aviso,
        texto: esPersonal
          ? 'Gasto guardado'
          : pagadoPorId
          ? pagadoPorId === user?.usuarioId
            ? 'Gasto registrado. Cada quien te paga su parte a ti.'
            : `Gasto registrado. Cada quien le paga su parte a ${nombreSimple(pagadoPorId)}.`
          : 'Gasto registrado y cuotas repartidas.',
      });
    } catch (error: any) {
      avisar('Error', mensajeDeError(error, 'No se pudo registrar el gasto.'));
    } finally {
      setGuardando(false);
    }
  };

  // Filas de la sección "Cuenta": cada fila es un hijo de Section para que lleve su separador
  const filasCuenta: React.ReactNode[] = [
    <Row
      key="pago"
      title="Pagó"
      value={pagadoPorId ? nombre(pagadoPorId) : 'El grupo'}
      onPress={() => setAbierto(abierto === 'pago' ? null : 'pago')}
    />,
  ];
  if (abierto === 'pago') {
    filasCuenta.push(
      <Row
        key="pago-grupo"
        title="El grupo"
        subtitle="Lo cobra el administrador"
        left={<View style={styles.sangria} />}
        right={<Palomita visible={pagadoPorId === null} />}
        chevron={false}
        onPress={() => {
          setPagadoPorId(null);
          setAbierto(null);
        }}
      />,
      ...miembros.map((m) => (
        <Row
          key={`pago-${m.usuarioId}`}
          title={nombre(m.usuarioId)}
          left={<Avatar nombre={m.nombreCompleto} size={28} />}
          right={<Palomita visible={pagadoPorId === m.usuarioId} />}
          chevron={false}
          onPress={() => {
            setPagadoPorId(m.usuarioId);
            setAbierto(null);
          }}
        />
      ))
    );
  }
  filasCuenta.push(
    <Row
      key="entre"
      title="Entre"
      value={entreTodos ? `Todos (${cuantos})` : `${cuantos} ${cuantos === 1 ? 'persona' : 'personas'}`}
      onPress={() => setAbierto(abierto === 'entre' ? null : 'entre')}
    />
  );
  if (abierto === 'entre') {
    filasCuenta.push(
      ...miembros.map((m) => (
        <Row
          key={`entre-${m.usuarioId}`}
          title={nombre(m.usuarioId)}
          left={<Avatar nombre={m.nombreCompleto} size={28} />}
          right={<Palomita visible={participantes.includes(m.usuarioId)} />}
          chevron={false}
          onPress={() => alternarParticipante(m.usuarioId)}
        />
      ))
    );
  }

  const nombreSimple = (id: number) => miembros.find((x) => x.usuarioId === id)?.nombreCompleto ?? 'Usuario';
  const pieCuenta = !pagadoPorId
    ? 'El grupo cobra el gasto y el administrador aprueba los pagos.'
    : pagadoPorId === user?.usuarioId
      ? 'Tú pagaste la cuenta: tu parte queda pagada, los demás te pagan a ti y tú apruebas sus pagos.'
      : `${nombreSimple(pagadoPorId)} pagó la cuenta: su parte queda pagada, los demás le pagan y ${nombreSimple(pagadoPorId)} aprueba los pagos.`;

  return (
    <View style={{ flex: 1 }}>
    <FormScroll style={styles.container} contentContainerStyle={{ paddingVertical: 20 }} keyboardShouldPersistTaps="handled">
      {/* CAMBIO (iOS v2): vista previa con icono según el concepto */}
      <View style={styles.cabecera}>
        <IconTile {...iconoDeGasto(concepto)} size={60} />
        <Text style={styles.cabeceraTitulo} numberOfLines={1}>{concepto.trim() || 'Nuevo gasto'}</Text>
      </View>

      <Section title="Gasto">
        <Field label="Concepto" placeholder="Ej. Cena en restaurante" value={concepto} onChangeText={setConcepto} />
        <Field label="Monto" placeholder="$0.00" keyboardType="decimal-pad" value={montoTotal} onChangeText={setMontoTotal} />
        <Field label="Notas" placeholder="Opcional" multiline value={descripcion} onChangeText={setDescripcion} />
      </Section>

      {/* NUEVO (pagos mixtos) */}
      {miembros.length > 0 && !esPersonal ? (
        <Section title="Cuenta" index={1} footer={pieCuenta}>
          {filasCuenta}
        </Section>
      ) : null}

      {!esPersonal ? (
      <Section title="Prorrateo automático" index={2} footer={`Se dividirá entre ${cuantos} ${cuantos === 1 ? 'miembro' : 'miembros'}.`}>
        <View style={styles.preview}>
          <Text style={styles.previewMonto}>{formatMoney(cuotaEstimada)}</Text>
          <Text style={styles.previewDetalle}>por persona</Text>
          <View style={styles.personas}>
            {Array.from({ length: Math.min(cuantos, 8) }).map((_, i) => (
              <View key={i} style={[styles.persona, { marginLeft: i === 0 ? 0 : -8 }]} />
            ))}
          </View>
        </View>
      </Section>
      ) : null}

      <View style={{ paddingHorizontal: 16 }}>
        <Button title={esPersonal ? 'Guardar gasto' : 'Guardar y asignar cuotas'} onPress={handleGuardar} loading={guardando} />
      </View>
    </FormScroll>
    <ExitoCheck
      visible={!!exito}
      texto={exito?.texto}
      onFin={() => {
        if (exito?.aviso) avisar('Presupuesto', exito.aviso);
        navigation.goBack();
      }}
    />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  cabecera: { alignItems: 'center', marginBottom: 22, gap: 10 },
  cabeceraTitulo: { ...type.title2, color: colors.label, paddingHorizontal: 30 },
  sangria: { width: 28 },
  preview: { alignItems: 'center', paddingVertical: 18 },
  previewMonto: { fontSize: 38, fontWeight: '800', letterSpacing: -1, color: colors.blue, fontVariant: ['tabular-nums'] },
  personas: { flexDirection: 'row', marginTop: 12 },
  persona: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.fill, borderWidth: 2, borderColor: '#FFFFFF' },
  previewDetalle: { ...type.footnote, color: colors.secondaryLabel, marginTop: 2 },
});
