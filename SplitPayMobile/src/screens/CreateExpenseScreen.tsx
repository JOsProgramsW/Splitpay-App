import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image } from 'react-native';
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
import { leerMonto, repartir, conSigno, soloMonto } from '../utils/reparto'; // NUEVO (mig3): monto por persona
import { HojaMonto } from '../components/HojaMonto'; // NUEVO (mig3)
import { DateField } from '../components/DateField';
import { hoyISO, esFechaValida } from '../utils/fechas';
import { SelectorCategoria } from '../components/SelectorCategoria';
import { FotoTicket } from '../components/Comprobante'; // NUEVO (mig4)
import { Hoja, CampoHoja } from '../components/Hoja';

type Props = NativeStackScreenProps<any, 'CreateExpense'>;

// Palomita azul de iOS para la opción elegida
const Palomita = ({ visible }: { visible: boolean }) => (
  <Ionicons name="checkmark" size={20} color={visible ? colors.blue : 'transparent'} />
);

// NUEVO (mig3): en "Entre" cada persona tiene una casilla, para que se lea como lista de selección
const Casilla = ({ marcada }: { marcada: boolean }) => (
  <Ionicons name={marcada ? 'checkbox' : 'square-outline'} size={24} color={marcada ? colors.blue : colors.tertiaryLabel} />
);

// CAMBIO (iOS): formulario agrupado; la lógica de guardado es la misma.
// NUEVO (pagos mixtos): filas "Pagó" y "Entre" dentro del mismo formulario.
//   - Pagó: el miembro que pagó la cuenta. CAMBIO (mig4): por defecto tú; ya no existe "El grupo",
//     porque confundía (todos, hasta quien pagó, quedaban debiendo).
//   - Entre: todos los miembros o solo algunos.
//   Al tocar una fila se abre su lista de opciones debajo, como en Ajustes de iOS.
export default function CreateExpenseScreen({ navigation, route }: Props) {
  const { user, esPersonal } = useAuth(); // NUEVO (mig2): en "Mis gastos" no hay a quién dividir
  const totalMiembros: number = route.params?.totalMiembros || 1;

  const [concepto, setConcepto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [montoTotal, setMontoTotal] = useState('');
  const [fechaGasto, setFechaGasto] = useState(hoyISO());
  const [categoria, setCategoria] = useState('');
  const [verCategoria, setVerCategoria] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null); // NUEVO (mig4): foto del ticket (opcional)
  // NUEVO (mig3): palomita al guardar y, si se cruzó el presupuesto, el aviso que va después
  const [exito, setExito] = useState<{ texto: string; aviso: string | null; tituloAviso?: string } | null>(null);

  // NUEVO (pagos mixtos)
  const [miembros, setMiembros] = useState<MiembroGrupo[]>([]);
  const [errorMiembros, setErrorMiembros] = useState(false);
  const [pagadoPorId, setPagadoPorId] = useState<number | null>(user?.usuarioId ?? null); // CAMBIO (mig4): por defecto tú
  const [participantes, setParticipantes] = useState<number[]>([]);
  const [abierto, setAbierto] = useState<'pago' | null>(null);
  const [verNotas, setVerNotas] = useState(false); // NUEVO (mig4): notas y foto en una hoja
  // NUEVO (mig3): montos fijados por persona (usuarioId → monto) y de quién está abierta la hoja "…"
  const [fijos, setFijos] = useState<Record<number, number>>({});
  const [hojaDe, setHojaDe] = useState<number | null>(null);
  const ultimaHoja = useRef<number | null>(null); // la hoja sigue mostrando a la misma persona mientras se cierra
  if (hojaDe !== null) ultimaHoja.current = hojaDe;

  const cargarMiembros = () => {
    gastoService
      .obtenerResumenGrupo()
      .then((r) => {
        setMiembros(r.miembros);
        setParticipantes(r.miembros.map((m) => m.usuarioId)); // al inicio: entre todos
        setErrorMiembros(false);
      })
      .catch(() => setErrorMiembros(true));
  };
  useEffect(() => {
    cargarMiembros();
  }, []);

  const nombre = (id: number) => {
    const m = miembros.find((x) => x.usuarioId === id);
    if (!m) return 'Usuario';
    return id === user?.usuarioId ? `${m.nombreCompleto} (tú)` : m.nombreCompleto;
  };

  const entreTodos = miembros.length === 0 || participantes.length === miembros.length;
  const cuantos = miembros.length === 0 ? totalMiembros : participantes.length;

  const montoNumerico = leerMonto(montoTotal) ?? 0;
  const cuotaEstimada = cuantos > 0 ? montoNumerico / cuantos : 0;

  // NUEVO (mig3): cuánto le toca a cada quien (mismo orden que la API: el de la lista de miembros)
  const enOrden = miembros.map((m) => m.usuarioId).filter((id) => participantes.includes(id));
  const hayFijos = Object.keys(fijos).length > 0;
  const reparto = repartir(montoNumerico, enOrden, fijos);
  const errorReparto = hayFijos && montoNumerico > 0 ? reparto.error : null;

  // Marca o desmarca a alguien en "Entre" (siempre debe quedar al menos uno)
  const alternarParticipante = (id: number) => {
    if (participantes.includes(id)) {
      if (participantes.length === 1) return;
      setParticipantes(participantes.filter((x) => x !== id));
      quitarFijo(id); // si sale de la cuenta, su monto ya no aplica
    } else {
      setParticipantes([...participantes, id]);
    }
  };

  const quitarFijo = (id: number) =>
    setFijos((f) => {
      const { [id]: _, ...resto } = f;
      return resto;
    });

  const ponerMonto = (id: number, monto: number) => {
    setFijos((f) => ({ ...f, [id]: monto }));
    if (!participantes.includes(id)) setParticipantes([...participantes, id]); // poner monto lo agrega
    setHojaDe(null);
    vibrar('exito');
  };

  // NUEVO (mig3): ¿con este gasto se llegó al 80 % o se pasó del presupuesto del mes? Regresa el aviso o null.
  const avisoPresupuesto = async (monto: number): Promise<string | null> => {
    if (!esPersonal) return null;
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
    if (!esPersonal && (errorMiembros || miembros.length === 0)) {
      avisar('No se pudo cargar el grupo', 'Intenta cargar los miembros antes de guardar el gasto.');
      return;
    }
    if (!concepto.trim()) {
      avisar('Validación', 'Ingresa el concepto del gasto.');
      return;
    }
    if (montoNumerico <= 0) {
      avisar('Revisa el monto', 'Escribe una cantidad válida mayor a cero, con hasta dos decimales.');
      return;
    }
    if (errorReparto) {
      avisar('Revisa los montos', errorReparto);
      return;
    }
    if (!esFechaValida(fechaGasto)) {
      avisar('Fecha no válida', 'Elige la fecha del gasto.');
      return;
    }

    try {
      setGuardando(true);
      const creado = await gastoService.crearGasto({
        concepto: concepto.trim(),
        descripcion: descripcion.trim() || undefined,
        montoTotal: montoNumerico,
        fechaGasto,
        categoria: categoria || undefined,
        pagadoPorId: pagadoPorId ?? undefined,
        participantesIds: entreTodos ? undefined : participantes,
        montos: hayFijos ? Object.entries(fijos).map(([id, monto]) => ({ usuarioId: Number(id), monto })) : undefined,
      });
      // NUEVO (mig4): la foto del ticket se sube aparte; si falla, el gasto ya quedó guardado
      let avisoFoto = '';
      if (ticket) {
        try {
          await gastoService.guardarTicket(creado.gastoId, ticket);
        } catch {
          avisoFoto = 'El gasto se guardó, pero la foto del ticket no. Agrégala desde el gasto.';
        }
      }
      // NUEVO (mig3): si se cruzó el 80 % o el 100 % del presupuesto, eso es lo que se avisa
      const presupuesto = await avisoPresupuesto(montoNumerico);
      const aviso = [presupuesto, avisoFoto].filter(Boolean).join(' ') || null;
      const tituloAviso = presupuesto ? 'Presupuesto' : 'Foto del ticket';
      vibrar('exito');
      // CAMBIO (mig3): en lugar del aviso "Listo", una palomita animada con el mismo texto
      setExito({
        aviso,
        tituloAviso,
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
      value={pagadoPorId ? nombre(pagadoPorId) : ''}
      onPress={() => setAbierto(abierto === 'pago' ? null : 'pago')}
    />,
  ];
  if (abierto === 'pago') {
    filasCuenta.push(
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
  // CAMBIO (mig4): una sola lista. Cada persona con su casilla (está o no en la cuenta) y lo que le toca;
  // tocar el monto lo cambia. Antes había "Dividir entre" y además "Así queda la cuenta" con lo mismo.
  filasCuenta.push(
    ...miembros.map((m) => {
      const marcado = participantes.includes(m.usuarioId);
      const fijo = fijos[m.usuarioId];
      return (
        <Row
          key={`entre-${m.usuarioId}`}
          title={nombre(m.usuarioId)}
          subtitle={m.usuarioId === pagadoPorId ? 'Pagó la cuenta' : fijo !== undefined ? 'Monto propio' : undefined}
          left={<Casilla marcada={marcado} />}
          marcada={marcado}
          right={
            marcado ? (
              <Pressable
                onPress={() => setHojaDe(m.usuarioId)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Cambiar cuánto le toca a ${m.nombreCompleto}`}
                style={({ pressed }) => [styles.montoPersona, pressed && { opacity: 0.5 }]}
              >
                <Text style={[styles.parte, fijo !== undefined && styles.parteFija]}>{formatMoney(reparto.montos[m.usuarioId] ?? 0)}</Text>
              </Pressable>
            ) : (
              <Text style={styles.fuera}>No entra</Text>
            )
          }
          chevron={false}
          onPress={() => alternarParticipante(m.usuarioId)}
        />
      );
    })
  );

  const nombreSimple = (id: number) => miembros.find((x) => x.usuarioId === id)?.nombreCompleto ?? 'Usuario';
  // CAMBIO (mig4): más corto
  const pieCuenta =
    (!pagadoPorId || pagadoPorId === user?.usuarioId
      ? 'Cada quien te paga su parte a ti.'
      : `Cada quien le paga su parte a ${nombreSimple(pagadoPorId).split(' ')[0]}.`) + ' Toca un monto para cambiarlo.';

  return (
    <View style={{ flex: 1 }}>
    <FormScroll style={styles.container} contentContainerStyle={{ paddingVertical: 20 }} keyboardShouldPersistTaps="handled">
      {/* CAMBIO (iOS v2): vista previa con icono según el concepto */}
      <View style={styles.cabecera}>
        <IconTile {...iconoDeGasto(concepto)} size={60} />
        {/* CAMBIO: sin concepto no se repite «Nuevo gasto» (ya está arriba) */}
        {concepto.trim() ? <Text style={styles.cabeceraTitulo} numberOfLines={1}>{concepto.trim()}</Text> : null}
      </View>

      <Section title="Gasto">
        <Field label="Concepto" placeholder="Ej. Cena en restaurante" value={concepto} onChangeText={setConcepto} />
        <Field label="Monto" placeholder="$0.00" keyboardType="decimal-pad" value={conSigno(montoTotal)} onChangeText={(t) => setMontoTotal(soloMonto(t))} />
        <DateField label="Fecha" value={fechaGasto} onChange={setFechaGasto} />
        <Row title="Categoría" value={categoria || 'Automática'} onPress={() => setVerCategoria(true)} />
        {/* CAMBIO (mig4): notas y foto del ticket en una hoja; aquí se ve lo que ya pusiste */}
        <Row
          title="Notas y foto"
          subtitle={descripcion.trim() || undefined}
          value={!descripcion.trim() && !ticket ? 'Opcional' : undefined}
          right={ticket ? <Image source={{ uri: ticket }} style={styles.miniatura} /> : undefined}
          onPress={() => setVerNotas(true)}
        />
      </Section>

      {!esPersonal && errorMiembros ? (
        <Section footer="Necesitamos cargar a los miembros para repartir este gasto.">
          <Row icon="cloud-offline" tint="gray" title="No se pudieron cargar los miembros" subtitle="Toca para intentar de nuevo" onPress={cargarMiembros} />
        </Section>
      ) : null}

      {/* NUEVO (pagos mixtos) */}
      {miembros.length > 0 && !esPersonal ? (
        <Section title="Cuenta" index={1} footer={pieCuenta}>
          {filasCuenta}
        </Section>
      ) : null}

      {errorReparto ? (
        <View style={styles.error}>
          <Ionicons name="alert-circle" size={18} color={colors.red} />
          <Text style={styles.errorTexto}>{errorReparto}</Text>
        </View>
      ) : null}

      <View style={{ paddingHorizontal: 16 }}>
        <Button title="Guardar gasto" onPress={handleGuardar} loading={guardando} />
      </View>
    </FormScroll>
    <Hoja visible={verNotas} titulo="Notas y foto" onCerrar={() => setVerNotas(false)}>
      <CampoHoja etiqueta="Notas (opcional)" value={descripcion} onChangeText={setDescripcion} multiline maxLength={300} style={styles.notas} />
      <FotoTicket
        valor={ticket}
        onCambiar={setTicket}
        antes={async () => {
          setVerNotas(false);
          await new Promise((r) => setTimeout(r, 450)); // espera a que la hoja termine de bajar
        }}
        despues={() => setVerNotas(true)}
      />
      <Button title="Listo" onPress={() => setVerNotas(false)} />
    </Hoja>
    <SelectorCategoria visible={verCategoria} valor={categoria} onElegir={setCategoria} onCerrar={() => setVerCategoria(false)} />
    <HojaMonto
      visible={hojaDe !== null}
      nombre={ultimaHoja.current !== null ? nombreSimple(ultimaHoja.current) : ''}
      enCuenta={ultimaHoja.current !== null && participantes.includes(ultimaHoja.current)}
      montoFijo={ultimaHoja.current !== null ? fijos[ultimaHoja.current] : undefined}
      parteIgual={ultimaHoja.current !== null ? reparto.montos[ultimaHoja.current] ?? cuotaEstimada : undefined}
      hayOtrosFijos={Object.keys(fijos).some((id) => Number(id) !== ultimaHoja.current)}
      puedeQuitar={participantes.length > 1}
      onPonerMonto={(monto) => hojaDe !== null && ponerMonto(hojaDe, monto)}
      onParteIgual={() => {
        if (hojaDe !== null) quitarFijo(hojaDe);
        setHojaDe(null);
      }}
      onAlternar={() => {
        if (hojaDe !== null) alternarParticipante(hojaDe);
        setHojaDe(null);
      }}
      onCerrar={() => setHojaDe(null)}
    />
    <ExitoCheck
      visible={!!exito}
      texto={exito?.texto}
      onFin={() => {
        if (exito?.aviso) avisar(exito.tituloAviso ?? 'Presupuesto', exito.aviso);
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
  miniatura: { width: 30, height: 30, borderRadius: 6, backgroundColor: colors.fill },
  notas: { minHeight: 90, textAlignVertical: 'top' },
  parte: { ...type.body, color: colors.label, fontWeight: '600', fontVariant: ['tabular-nums'] },
  parteFija: { color: colors.blue },
  montoPersona: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: colors.tertiaryFill },
  fuera: { ...type.subhead, color: colors.tertiaryLabel },
  error: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginHorizontal: 20, marginTop: -10, marginBottom: 18 },
  errorTexto: { ...type.subhead, color: colors.red, flex: 1 },
});
