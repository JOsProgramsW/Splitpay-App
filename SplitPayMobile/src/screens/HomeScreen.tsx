import { useRefresco } from '../utils/refresco';
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, useWindowDimensions, Animated } from 'react-native';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { gastoService } from '../services/gastoService';
import { cuotaService } from '../services/cuotaService';
import { GastoResponse, GrupoResumen, Saldo } from '../types/gastos';
import { ExpenseCard } from '../components/ExpenseCard';
import { Section, Row, Pressy, FadeIn, IconTile, Avatar, Progress, IconName, Button, useContador, Esqueleto, vibrar } from '../components/IOS';
import { useEsAncho } from '../utils/pantalla';
import { colors, TintName, type, formatMoney, raisedShadow, softShadow, colorDeModo } from '../theme/ios';
import { grupoService } from '../services/grupoService';
import { nombreRol, plural } from '../utils/textos';
import { Tutorial, PasoTutorial } from '../components/Tutorial';
import { storage } from '../utils/storage';
import { recurrenteService } from '../services/recurrenteService';
import { GastoRecurrente } from '../types/recurrentes';
import { iconoDeGasto } from '../utils/iconos';
import { proximosCobros, cuandoSeCobra, programarRecordatorios } from '../utils/recordatorios';
import { avisar, confirmar, mensajeDeError } from '../utils/alerta';
import { Hoja } from '../components/Hoja'; // NUEVO (mig4)
import { PrimerosPasos, PasoId } from '../components/PrimerosPasos'; // NUEVO (mig3)
import { iconoGrupo } from '../utils/plantillas'; // NUEVO (mig4)
import { SelectorModo, PedidoGrupo } from '../components/SelectorModo'; // NUEVO (mig3)
import * as Clipboard from 'expo-clipboard'; // NUEVO (mig4): copiar los datos para pagarle a alguien

// CAMBIO (iOS v2): encabezado con avatar y fecha, tarjeta principal oscura (estilo Wallet),
// accesos rápidos en cuadrícula con iconos de sistema y entradas animadas.
// CAMBIO (mig2, frontend): rol en español, textos en singular/plural, la sección de grupos dice qué
// se puede hacer ahí, y el avatar ya no cierra la sesión por sorpresa (queda el botón de abajo).
// CAMBIO (mig2, frontend 2): Inicio más simple y en azul. La tarjeta grande solo dice tu deuda (ya no repite el
// grupo), "Grupo" es una sola fila, "Últimos movimientos" solo aparece si hay gastos y "Cerrar sesión"
// se movió a Mis grupos.
// CAMBIO (mig2): tu foto abre "Mi perfil" (ahí está Cerrar sesión).
// NUEVO (mig2): tutorial guiado la primera vez que entras a un grupo (se puede repetir desde Mi perfil).
// NUEVO (mig2): "Próximos cobros" (pagos periódicos de los próximos 7 días) y modo "Mis gastos" para usar
// la app sin grupo: la tarjeta dice lo que gastaste este mes y no hay deudas, cuotas ni miembros.
export default function HomeScreen() {
  const { user, grupoActivo, esAdmin, esPersonal, cambiarGrupo } = useAuth();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const esAncho = useEsAncho(); // en PC los accesos van en 4 columnas
  const { width: ancho, height: alto } = useWindowDimensions();
  const altoBarra = useBottomTabBarHeight(); // NUEVO (mig3): para iluminar la barra en el tutorial

  const [resumen, setResumen] = useState<GrupoResumen | null>(null);
  const [ultimosGastos, setUltimosGastos] = useState<GastoResponse[]>([]);
  const [totalGastos, setTotalGastos] = useState(0);
  const [porAprobar, setPorAprobar] = useState(0); // NUEVO: pagos reportados que el admin debe revisar
  const [totalGrupos, setTotalGrupos] = useState(0); // NUEVO (mig2): para la fila "Mis grupos"
  const [cargando, setCargando] = useState(true);
  const [errorDashboard, setErrorDashboard] = useState(false);
  const cargaActual = useRef(0);
  const [periodicos, setPeriodicos] = useState<GastoRecurrente[]>([]); // NUEVO (mig2): para "Próximos cobros"
  const [abriendo, setAbriendo] = useState(false); // NUEVO (mig2): creando "Mis gastos"
  const [verGrupos, setVerGrupos] = useState(false); // NUEVO (mig4): lista de grupos
  // NUEVO: en Mis gastos, si aún no tienes grupos, una tarjeta para unirte o crear uno
  const [pedidoGrupo, setPedidoGrupo] = useState<PedidoGrupo>(null);
  const [sinGrupos, setSinGrupos] = useState(false);
  useEffect(() => {
    if (!esPersonal) return setSinGrupos(false);
    grupoService.misGrupos().then((l) => setSinGrupos(!l.some((g) => !g.esPersonal))).catch(() => setSinGrupos(false));
  }, [esPersonal, grupoActivo?.grupoId]);

  // NUEVO (mig2): tutorial guiado. Se guarda por usuario si ya lo vio.
  const [verTutorial, setVerTutorial] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const heroRef = useRef<React.ComponentRef<typeof View>>(null);
  const gridRef = useRef<React.ComponentRef<typeof View>>(null);
  const modoRef = useRef<React.ComponentRef<typeof View>>(null); // NUEVO (mig3): selector de modo

  // NUEVO (mig3): al cambiar a Mis gastos o a otro grupo, un aviso flotante del color del modo dice dónde quedaste.
  // Sube desde abajo al centro, encima de la pantalla (no dentro de la lista), así no empuja el contenido.
  const [cambio, setCambio] = useState<{ texto: string; personal: boolean } | null>(null);
  const verCambio = useRef(new Animated.Value(0)).current;
  const grupoAnterior = useRef(grupoActivo?.grupoId);
  useEffect(() => {
    const id = grupoActivo?.grupoId;
    if (grupoAnterior.current && id && id !== grupoAnterior.current) {
      const personal = !!grupoActivo?.esPersonal;
      setCambio({ personal, texto: personal ? 'Estás en Mis gastos' : `Estás en ${grupoActivo?.nombreGrupo}` });
      verCambio.setValue(0);
      Animated.sequence([
        Animated.spring(verCambio, { toValue: 1, friction: 8, tension: 90, useNativeDriver: true }),
        Animated.delay(2200),
        Animated.timing(verCambio, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]).start(({ finished }) => finished && setCambio(null));
    }
    grupoAnterior.current = id;
  }, [grupoActivo?.grupoId]);
  const posY = useRef({ grid: 0 }); // dónde está cada parte dentro de la lista
  const claveTutorial = `tutorial_visto_${user?.usuarioId}`;

  const cargarDashboard = async () => {
    if (!grupoActivo) return setCargando(false); // cuenta sin grupo: no hay nada que cargar
    const carga = ++cargaActual.current;
    try {
      setCargando(true);
      const [datosResumen, listaGastos] = await Promise.all([gastoService.obtenerResumenGrupo(), gastoService.listarGastos()]);
      if (carga !== cargaActual.current) return;
      setResumen(datosResumen);
      setUltimosGastos(listaGastos.slice(0, 3));
      setTotalGastos(listaGastos.length);
      setErrorDashboard(false);
      // CAMBIO (pagos mixtos): cualquier miembro puede tener pagos por aprobar (si pagó una cuenta)
      const [aprobaciones, grupos, pagos] = await Promise.allSettled([
        cuotaService.listarPorAprobar(), grupoService.misGrupos(), recurrenteService.listar(),
      ]);
      if (carga !== cargaActual.current) return;
      if (aprobaciones.status === 'fulfilled') setPorAprobar(aprobaciones.value.length);
      if (grupos.status === 'fulfilled') setTotalGrupos(grupos.value.length);
      // NUEVO (mig2): próximos cobros y recordatorios del teléfono al día
      if (pagos.status === 'fulfilled') {
        setPeriodicos(pagos.value);
        programarRecordatorios(pagos.value, grupoActivo);
      }
    } catch (error) {
      if (carga === cargaActual.current) setErrorDashboard(true);
    } finally {
      if (carga === cargaActual.current) setCargando(false);
    }
  };
  const refresco = useRefresco(cargarDashboard); // NUEVO (mig2): ya no se activa solo al volver a la pantalla

  // CAMBIO: al volver a Inicio se queda lo que ya se veía mientras se actualiza (antes se quedaba en blanco).
  // Solo se limpia cuando cambias de grupo.
  const grupoMostrado = useRef<number | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      if (grupoMostrado.current !== grupoActivo?.grupoId) {
        setResumen(null);
        setUltimosGastos([]);
        setTotalGastos(0);
        grupoMostrado.current = grupoActivo?.grupoId;
      }
      setErrorDashboard(false);
      cargarDashboard();
      return () => { cargaActual.current++; };
    }, [grupoActivo?.grupoId, esAdmin])
  );

  // NUEVO (mig2): si no lo ha visto, el tutorial empieza solo (después de que entra la pantalla)
  useFocusEffect(
    useCallback(() => {
      if (!grupoActivo || !user) return;
      let t: ReturnType<typeof setTimeout> | undefined;
      storage.get(claveTutorial).then((visto) => {
        if (!visto) t = setTimeout(() => setVerTutorial(true), 900);
      });
      return () => t && clearTimeout(t);
    }, [grupoActivo?.grupoId, user?.usuarioId])
  );

  // NUEVO (mig2): usar la app sin grupo
  // CAMBIO (mig3): sin grupo ya no se pregunta "¿Cómo quieres empezar?": se abre Mis gastos directo.
  // Desde ahí, "Dividir gastos con alguien" lleva a crear un grupo o unirse con un código.
  const [errorPersonal, setErrorPersonal] = useState<string | null>(null);
  const abrirMisGastos = async () => {
    try {
      setAbriendo(true);
      setErrorPersonal(null);
      await cambiarGrupo(await grupoService.personal());
    } catch (error) {
      setErrorPersonal(mensajeDeError(error, 'Revisa tu conexión e intenta de nuevo.'));
    } finally {
      setAbriendo(false);
    }
  };
  useEffect(() => {
    if (!grupoActivo && user && !abriendo && !errorPersonal) abrirMisGastos();
  }, [grupoActivo?.grupoId, user?.usuarioId]);

  // NUEVO (mig3): a dónde lleva cada paso de "Primeros pasos"
  const irAPaso = (paso: PasoId) => {
    const destinos: Record<PasoId, () => void> = {
      gasto: () => navigation.navigate('CreateExpense', {}),
      presupuesto: () => navigation.navigate('Resumen'),
      periodico: () => navigation.navigate('CreateRecurring'),
      invitar: () => navigation.navigate('Groups'),
      resumen: () => navigation.navigate('Resumen'),
    };
    destinos[paso]();
  };

  const terminarTutorial = () => {
    setVerTutorial(false);
    storage.set(claveTutorial, '1');
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const pasosTutorial: PasoTutorial[] = [
    {
      ref: heroRef,
      y: () => 0,
      icon: 'wallet',
      titulo: esPersonal ? 'Lo que gastas' : 'Quién le debe a quién',
      texto: esPersonal
        ? 'Aquí ves cuánto llevas gastado este mes. Cada gasto que anotes se suma aquí.'
        : 'Quien paga un gasto lo anota; los demás le deben su parte. Aquí ves a quién le debes, o quién te debe a ti.',
    },
    {
      ref: gridRef,
      y: () => posY.current.grid,
      icon: 'apps',
      titulo: 'Lo que puedes hacer',
      // CAMBIO (mig3): Nuevo gasto y Gastos ya no están aquí, se movieron a la barra de abajo
      texto: esPersonal
        ? 'Pagos fijos repite Netflix o la renta cada mes, y en Estado de cuenta lo descargas en PDF o Excel.'
        : esAdmin
        ? 'Pagos fijos repite la renta o la luz cada mes, y en Estado de cuenta ves lo de cada miembro.'
        : 'En Estado de cuenta ves lo que has pagado y lo que te falta.',
    },
    {
      // CAMBIO (mig3): este paso ilumina el selector de arriba (dónde estás y cómo cambiar)
      ref: modoRef,
      y: () => 0,
      icon: esPersonal ? 'person' : 'people',
      titulo: 'Dónde estás',
      texto: esPersonal
        ? 'Arriba dice dónde estás. Toca el nombre para pasar a un grupo, crear uno o unirte con un código.'
        : 'Arriba dice en qué grupo estás. Toca el nombre para cambiar de grupo; la foto de la derecha te lleva a los miembros y a invitar.',
    },
    {
      // CAMBIO (mig3): este paso ahora ilumina la barra de pestañas de abajo
      zona: () => ({ x: 0, y: alto - altoBarra, w: ancho, h: altoBarra }),
      y: () => 0,
      icon: 'albums',
      titulo: 'La barra de abajo',
      texto: 'El botón azul + anota un gasto desde cualquier pestaña. En Gastos ves las cuentas; en Resumen, el total del mes.',
    },
  ];

  // CAMBIO (mig4): una sola cuenta con cada persona. Si Beto te debe $300 y tú le debes $30,
  // se ve "Beto te debe $270". El total es lo que te deben menos lo que debes.
  const cuentas = resumen?.cuentas ?? [];
  const neto = cuentas.reduce((t, c) => t + c.monto, 0);
  const [verAyuda, setVerAyuda] = useState(false);
  const saldarCon = async (c: Saldo) => {
    const nombre = c.nombre.split(' ')[0];
    if (c.monto < 0) {
      // NUEVO (mig4): si guardó cómo pagarle, se muestra y se puede copiar
      if (c.datosPago) {
        const copiar = await confirmar(
          `Le debes ${formatMoney(-c.monto)} a ${nombre}`,
          `Así le pagas a ${nombre}:
${c.datosPago}

Cuando lo reciba, lo marca en la app y aquí queda en ceros.`,
          'Copiar datos',
        );
        if (copiar) {
          await Clipboard.setStringAsync(c.datosPago);
          vibrar('exito');
          avisar('Copiado', `Pégalo en la app de tu banco para pagarle a ${nombre}.`);
        }
        return;
      }
      avisar(`Le debes ${formatMoney(-c.monto)} a ${nombre}`, `Págale por fuera de la app (efectivo o transferencia). Cuando ${nombre} lo reciba, lo marca en la app y aquí queda en ceros.`);
      return;
    }
    const ok = await confirmar(`¿${nombre} ya te pagó ${formatMoney(c.monto)}?`, 'Se marca como pagado todo lo que había entre ustedes dos en este grupo.', 'Ya me pagó');
    if (!ok) return;
    try {
      const r = await cuotaService.saldar(c.usuarioId);
      vibrar('exito');
      avisar('Listo', r.mensaje);
      cargarDashboard();
    } catch (error: any) {
      avisar('No se pudo', mensajeDeError(error, 'Intenta de nuevo.'));
    }
  };
  // NUEVO (mig3): saludo según la hora y el monto principal que "cuenta" al aparecer
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const montoHero = useContador(esPersonal ? resumen?.gastadoEsteMes ?? 0 : Math.abs(neto));

  const acciones: { icon: IconName; tint: TintName; titulo: string; sub: string; ir: () => void; soloAdmin?: boolean }[] = [
    // CAMBIO (mig3): Gastos y Nuevo gasto ya están en la barra de pestañas (no se repiten aquí)
    { icon: 'repeat', tint: 'blue', titulo: 'Pagos fijos', sub: 'Renta, luz, internet', ir: () => navigation.navigate('Recurring') },
    { icon: 'document-text', tint: 'blue', titulo: 'Estado de cuenta', sub: 'En PDF o Excel', ir: () => navigation.navigate('Statement') },
  ];
  const proximos = proximosCobros(periodicos).slice(0, 3); // NUEVO (mig2)
  const visibles = acciones.filter((a) => !a.soloAdmin || esAdmin);

  // CAMBIO (mig3): sin grupo se está abriendo Mis gastos; se ve el esqueleto de Inicio mientras tanto
  if (!grupoActivo) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30 }}>
        <FadeIn style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.saludo}>{saludo}, {user?.nombreCompleto?.split(' ')[0]}</Text>
          </View>
          {/* Sin grupo no hay barra de pestañas: la foto abre Mi perfil (para cerrar sesión) */}
          <Pressy onPress={() => navigation.navigate('PerfilSolo')} accessibilityLabel="Mi perfil">
            <Avatar nombre={user?.nombreCompleto ?? '?'} size={42} tint="blue" />
          </Pressy>
        </FadeIn>

        {errorPersonal ? (
          <FadeIn index={1} style={[styles.bienvenida, softShadow]}>
            <IconTile icon="cloud-offline" tint="gray" size={56} />
            <Text style={styles.bienvenidaTitulo}>No se pudo abrir Mis gastos</Text>
            <Text style={styles.bienvenidaTexto}>{errorPersonal}</Text>
            <View style={styles.bienvenidaBotones}>
              <Button title="Intentar de nuevo" icon="refresh" onPress={abrirMisGastos} loading={abriendo} />
            </View>
          </FadeIn>
        ) : (
          <View style={{ marginHorizontal: 16, gap: 14 }}>
            <Esqueleto alto={150} redondeo={22} />
            <Esqueleto alto={230} redondeo={18} />
            <Esqueleto alto={110} redondeo={18} />
          </View>
        )}
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: altoBarra + 30 }}
      refreshControl={<RefreshControl {...refresco} tintColor={colors.blue} />}
    >
      {/* CAMBIO (mig4): arriba la fecha y el nombre del grupo con una flechita. Tocar el nombre abre
          tus grupos (cambiar, crear o unirte); la foto de la derecha abre la información del grupo
          (en Mis gastos, tu foto abre tu perfil). */}
      <View style={styles.header}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View ref={modoRef} collapsable={false} style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
            <Pressy onPress={() => setVerGrupos(true)} escala={0.98} style={styles.titulo} accessibilityLabel={`Estás en ${esPersonal ? 'Mis gastos' : grupoActivo.nombreGrupo}. Toca para cambiar de grupo`}>
              <Text style={styles.nombreGrupo} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{esPersonal ? 'Mis gastos' : grupoActivo.nombreGrupo}</Text>
              <Ionicons name="chevron-down" size={20} color={colors.blue} style={{ marginTop: 4 }} />
            </Pressy>
          </View>
        </View>
        <Pressy
          onPress={() => navigation.navigate(esPersonal ? 'Profile' : 'Groups')}
          accessibilityLabel={esPersonal ? 'Mi perfil' : 'Información del grupo'}
        >
          {/* CAMBIO: el grupo se ve como grupo (ícono de personas), no como si fuera tu foto */}
          {esPersonal ? <Avatar nombre={user?.nombreCompleto ?? '?'} size={44} /> : <IconTile icon={iconoGrupo(grupoActivo?.uso)} tint="blue" size={44} />}
        </Pressy>
      </View>
      <SelectorModo abierta={verGrupos} onCerrar={() => setVerGrupos(false)} pedido={pedidoGrupo} />

      {errorDashboard ? (
        <FadeIn style={[styles.bienvenida, softShadow]}>
          <IconTile icon="cloud-offline" tint="gray" size={56} />
          <Text style={styles.bienvenidaTitulo}>No se pudo cargar Inicio</Text>
          <Text style={styles.bienvenidaTexto}>Revisa la conexión e intenta de nuevo para ver tus saldos y gastos.</Text>
          <Button title="Intentar de nuevo" icon="refresh" onPress={cargarDashboard} loading={cargando} />
        </FadeIn>
      ) : cargando && !resumen ? (
        <View style={{ marginHorizontal: 16, gap: 14 }}>
          <Esqueleto alto={150} redondeo={22} />
          <Esqueleto alto={100} redondeo={18} />
        </View>
      ) : <>
      {/* Tarjeta principal */}
      <FadeIn index={1} style={[styles.heroWrap, raisedShadow]}>
          <View ref={heroRef} collapsable={false} style={[styles.hero, { backgroundColor: colorDeModo(esPersonal) }]}>
            {/* brillo natural muy tenue en la parte superior */}
            <LinearGradient colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']} style={StyleSheet.absoluteFill} pointerEvents="none" />

            {esPersonal ? (
              <>
                {/* NUEVO (mig2): en "Mis gastos" no hay deuda, se muestra lo gastado en el mes */}
                <Text style={styles.heroLabel}>Gastaste este mes</Text>
                <Text style={styles.heroMonto}>{formatMoney(montoHero)}</Text>
                {/* CAMBIO: el conteo de gastos sobraba; solo se anima a anotar el primero */}
                {totalGastos === 0 ? <Text style={styles.heroSub}>Anota tu primer gasto para empezar</Text> : null}
              </>
            ) : (
            <>
            {/* CAMBIO (mig4): dice a quién le debes o quién te debe, por nombre */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={styles.heroLabel}>{neto > 0 ? 'Te deben en total' : neto < 0 ? 'Debes en total' : 'Estás al corriente'}</Text>
              <Pressy onPress={() => setVerAyuda(true)} accessibilityLabel="Cómo funcionan los grupos" style={{ padding: 8, margin: -8 }}>
                <Ionicons name="help-circle-outline" size={24} color="#FFFFFF" />
              </Pressy>
            </View>
            <Text style={styles.heroMonto}>{formatMoney(montoHero)}</Text>
            <Text style={styles.heroSub} numberOfLines={2}>
              {cuentas.length === 0
                ? totalGastos === 0
                  ? 'Anota el primer gasto que pagaste'
                  : 'Nadie le debe a nadie'
                : 'Abajo ves la cuenta con cada persona'}
            </Text>
            </>
            )}
          </View>
      </FadeIn>

      {/* NUEVO: ¿te invitaron? Unirse o crear grupo a la vista, sin buscar en menús */}
      {esPersonal && sinGrupos ? (
        <FadeIn index={2} style={[styles.invitado, softShadow]}>
          <Text style={styles.invitadoTitulo}>¿Te invitaron a un grupo?</Text>
          <Text style={styles.invitadoTexto}>Escribe el código que te mandaron tus amigos, o crea un grupo y mándales el tuyo.</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Unirme" icon="enter-outline" size="medium" style={{ flex: 1 }} onPress={() => setPedidoGrupo((p) => ({ hoja: 'unirse', n: (p?.n ?? 0) + 1 }))} />
            <Button title="Crear grupo" icon="add" size="medium" variant="tinted" style={{ flex: 1 }} onPress={() => setPedidoGrupo((p) => ({ hoja: 'crear', n: (p?.n ?? 0) + 1 }))} />
          </View>
        </FadeIn>
      ) : null}

      {/* NUEVO (mig4): la cuenta con cada persona; tocarla dice qué hacer */}
      {!esPersonal && cuentas.length > 0 ? (
        <Section title="Cuentas" index={2}>
          {cuentas.map((c) => (
            <Row
              key={c.usuarioId}
              left={<Avatar nombre={c.nombre} size={36} />}
              title={c.monto > 0 ? `${c.nombre.split(' ')[0]} te debe` : `Le debes a ${c.nombre.split(' ')[0]}`}
              subtitle={c.monto > 0 ? 'Toca cuando te pague' : c.datosPago ? 'Toca para ver cómo pagarle' : 'Págale por fuera de la app'}
              value={formatMoney(Math.abs(c.monto))}
              valueColor={c.monto > 0 ? colors.green : colors.orange}
              onPress={() => saldarCon(c)}
            />
          ))}
        </Section>
      ) : null}

      {/* NUEVO (mig4): cómo funcionan los grupos, solo al tocar el "?" */}
      <Hoja visible={verAyuda} titulo="Cómo funciona" onCerrar={() => setVerAyuda(false)}>
        <Section>
          <Row icon="card" tint="blue" title="1. Alguien paga la cuenta" subtitle="El hotel, la cena, la renta…" chevron={false} />
          <Row icon="add-circle" tint="blue" title="2. Lo anota en el grupo" subtitle="Se divide entre los que fueron" chevron={false} />
          <Row icon="checkmark-circle" tint="green" title="3. Cada quien le paga su parte" subtitle="Por fuera de la app; aquí se lleva la cuenta" chevron={false} />
        </Section>
      </Hoja>

      {!esPersonal && resumen ? (
        <View style={styles.panorama}>
          <View style={{ flex: 1 }}>
          <Pressy onPress={() => navigation.navigate('Resumen')} accessibilityLabel={`Gasto del grupo este mes: ${formatMoney(resumen.gastadoEsteMes ?? 0)}. Ver resumen`} style={styles.panoramaCard}>
            <View style={styles.panoramaIcon}><Ionicons name="bar-chart-outline" size={20} color={colors.blue} /></View>
            <Text style={styles.panoramaValor} numberOfLines={1} adjustsFontSizeToFit>{formatMoney(resumen.gastadoEsteMes ?? 0)}</Text>
            <Text style={styles.panoramaEtiqueta}>Gastado este mes</Text>
          </Pressy>
          </View>
          <View style={{ flex: 1 }}>
          <Pressy onPress={() => navigation.navigate('Groups')} accessibilityLabel={`${plural(resumen.totalMiembros, "integrante")}. Ver grupo`} style={styles.panoramaCard}>
            <View style={styles.panoramaIcon}><Ionicons name="people-outline" size={21} color={colors.blue} /></View>
            <Text style={styles.panoramaValor}>{resumen.totalMiembros}</Text>
            <Text style={styles.panoramaEtiqueta}>{resumen.totalMiembros === 1 ? 'Integrante' : 'Integrantes'}</Text>
          </Pressy>
          </View>
        </View>
      ) : null}

      {/* NUEVO (mig3): Primeros pasos (solo quien puede hacerlos: el admin, o tú en Mis gastos) */}
      {esAdmin && user ? (
        <PrimerosPasos
          resumen={resumen /* CAMBIO (mig4): ya no se oculta mientras recarga, así las tarjetas de abajo no brincan */}
          totalGastos={totalGastos}
          totalRecurrentes={periodicos.length}
          esPersonal={esPersonal}
          uso={grupoActivo?.uso}
          usuarioId={user.usuarioId}
          onIr={irAPaso}
        />
      ) : null}

      {/* Accesos rápidos */}
      <View ref={gridRef} collapsable={false} style={styles.grid} onLayout={(e) => (posY.current.grid = e.nativeEvent.layout.y)}>
        {visibles.map((a, i) => (
          <FadeIn key={a.titulo} index={i + 2} style={styles.tileWrap}>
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

      {porAprobar > 0 ? (
        <Section index={6}>
          <Row
            icon="checkmark-done"
            tint="blue"
            title="Pagos por aprobar"
            value={String(porAprobar)}
            valueColor={colors.blue}
            onPress={() => navigation.navigate('Approvals')}
          />
        </Section>
      ) : null}

      {/* NUEVO (mig2): recordatorio dentro de la app de los pagos periódicos que vienen */}
      {proximos.length > 0 ? (
        <Section title="Próximos pagos" index={6}>
          {proximos.map((r) => (
            <Row
              key={r.recurrenteId}
              left={<IconTile {...iconoDeGasto(r.concepto)} size={34} />}
              title={r.concepto}
              subtitle={`Toca ${cuandoSeCobra(r.proximaFecha)} · ${r.frecuencia.toLowerCase()}`}
              value={formatMoney(r.montoTotal)}
              onPress={() => navigation.navigate('Recurring')}
            />
          ))}
        </Section>
      ) : null}

      {ultimosGastos.length > 0 ? (
        <Section title="Últimos movimientos" index={7}>
          {ultimosGastos.map((g) => (
            <Pressy key={g.gastoId} onPress={() => navigation.navigate('ExpenseDetail', { gastoId: g.gastoId })} escala={0.985}>
              <ExpenseCard gasto={g} />
            </Pressy>
          ))}
        </Section>
      ) : !cargando ? (
        <Section title="Últimos movimientos" index={7}>
          <Row icon="receipt-outline" tint="blue" title="Aún no hay movimientos" subtitle="Anota un gasto para comenzar." chevron={false} onPress={() => navigation.navigate('CreateExpense', {})} />
        </Section>
      ) : null}
      </>}

      <Tutorial visible={verTutorial} pasos={pasosTutorial} scrollRef={scrollRef} onTerminar={terminarTutorial} />
    </ScrollView>

    {cambio ? (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.cambio,
          raisedShadow,
          {
            bottom: 28, // sobre la barra, encima del botón +
            backgroundColor: colorDeModo(cambio.personal),
            opacity: verCambio,
            transform: [{ translateY: verCambio.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
          },
        ]}
      >
        <Ionicons name={cambio.personal ? 'person' : 'people'} size={18} color="#FFFFFF" />
        <Text style={styles.cambioTexto} numberOfLines={1}>{cambio.texto}</Text>
      </Animated.View>
    ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, marginBottom: 16 },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nombreGrupo: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5, color: colors.label, marginTop: 2, flexShrink: 1 },
  fecha: { fontSize: 13, fontWeight: '600', color: colors.secondaryLabel, letterSpacing: 0.3 },
  saludo: { ...type.largeTitle, color: colors.label, marginTop: 2, flexShrink: 1 },
  cambio: { position: 'absolute', alignSelf: 'center', maxWidth: '92%', flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, paddingHorizontal: 16, borderRadius: 999 },
  cambioTexto: { color: '#FFFFFF', fontSize: 15, fontWeight: '600', flexShrink: 1 },

  heroWrap: { marginHorizontal: 16, marginBottom: 18, borderRadius: 24 },
  // Tarjeta oscura sólida (como las tarjetas de Wallet) con borde fino para que se vea definida
  // CAMBIO (mig2): azul sólido de la paleta (antes negro)
  hero: { borderRadius: 24, padding: 20, overflow: 'hidden', backgroundColor: colors.blue, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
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
  heroLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 15, fontWeight: '500' },
  heroMonto: { color: '#FFFFFF', fontSize: 44, fontWeight: '800', letterSpacing: -1.2, marginTop: 2, fontVariant: ['tabular-nums'] },
  heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '500', marginTop: 2 },
  heroStats: {
    marginTop: 18,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  statLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '600' },
  statValor: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', marginTop: 1, fontVariant: ['tabular-nums'] },
  panorama: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginBottom: 18 },
  panoramaCard: { flex: 1, backgroundColor: colors.card, borderRadius: 18, padding: 15, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  panoramaIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: 'rgba(0,122,255,0.09)', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  panoramaValor: { ...type.title3, color: colors.label, fontWeight: '700', fontVariant: ['tabular-nums'] },
  panoramaEtiqueta: { ...type.footnote, color: colors.secondaryLabel, marginTop: 4 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: 11, marginBottom: 14 },
  grupoWrap: { marginHorizontal: 16, marginBottom: 26 },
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
  invitado: { marginHorizontal: 16, marginBottom: 18, padding: 18, borderRadius: 18, backgroundColor: colors.card, gap: 6 },
  invitadoTitulo: { ...type.headline, color: colors.label },
  invitadoTexto: { ...type.subhead, color: colors.secondaryLabel, lineHeight: 21, marginBottom: 8 },
  bienvenidaTitulo: { ...type.title2, color: colors.label, marginTop: 16, textAlign: 'center' },
  bienvenidaTexto: { ...type.subhead, color: colors.secondaryLabel, textAlign: 'center', marginTop: 6, lineHeight: 21 },
  bienvenidaBotones: { alignSelf: 'stretch', gap: 10, marginTop: 22 },
  tileSub: { ...type.footnote, color: colors.secondaryLabel },
});
