import { useRefresco } from '../utils/refresco';
import React, { useState, useCallback, useLayoutEffect } from 'react';
import { View, Text, StyleSheet, RefreshControl, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { gastoService } from '../services/gastoService';
import { MiGrupo } from '../types/grupos';
import { MiembroGrupo } from '../types/gastos';
import { Section, Row, Button, Avatar, FadeIn, IconTile } from '../components/IOS';
import { BotonEncabezado } from '../navigation/BotonEncabezado';
import { FormScroll } from '../components/Teclado'; // NUEVO (mig3): el teclado no tapa los campos
import { Hoja, CampoHoja } from '../components/Hoja';
import { HojaInvitar } from '../components/HojaInvitar';
import { colors, type, formatMoney, softShadow } from '../theme/ios';
import { avisar, confirmar, elegirOpcion, mensajeDeError } from '../utils/alerta';
import { HojaUso } from '../components/HojaUso'; // NUEVO (mig4)
import { plantillaDe, iconoGrupo } from '../utils/plantillas'; // NUEVO (mig4)
import { plural } from '../utils/textos';

// Información del grupo activo (antes "Mis grupos").
// NUEVO (mig2): "Mis gastos" (sin grupo) aparece como una opción más; ahí no hay código ni miembros.
// NUEVO (damc2): editar el grupo, salir, expulsar y pasar la administración.
// CAMBIO (mig4): se ve como la información de un grupo en WhatsApp:
//   1. Encabezado: foto, nombre con lápiz (admin), "Grupo · n miembros" y descripción.
//   2. Miembros, cada uno con su deuda y la etiqueta Admin.
//   3. "Salir del grupo", solo y al final.
//   Invitar es el ícono de arriba a la derecha (como la flecha de atrás). Cambiar de grupo, crear uno
//   o unirse se hace con el botón de Inicio, así que aquí ya no aparecen otros grupos.
//   Al tocar un miembro, el admin ve qué puede hacer; antes de salir o expulsar se avisa si hay deuda,
//   y si eres el único admin primero eliges quién se queda a cargo.
type HojaAbierta = 'editar' | 'invitar' | 'uso' | null;

export default function GroupsScreen() {
  const { user, grupoActivo, cambiarGrupo } = useAuth();
  const navigation = useNavigation<any>();

  const [grupos, setGrupos] = useState<MiGrupo[]>([]);
  const [miembros, setMiembros] = useState<MiembroGrupo[]>([]);
  // NUEVO (mig4): resumen del grupo (gastado y número de gastos)
  const [totales, setTotales] = useState<{ gastado: number; gastos: number } | null>(null);
  // CAMBIO: la cuenta con cada persona es la misma que en Inicio (neto contigo), así nadie ve dos cantidades
  const [cuentas, setCuentas] = useState<Record<number, number>>({});
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [hoja, setHoja] = useState<HojaAbierta>(null); // NUEVO (mig4)
  const [nombreEditar, setNombreEditar] = useState('');
  const [descripcionEditar, setDescripcionEditar] = useState('');

  const esAdmin = grupoActivo?.rol === 'Admin' && !grupoActivo?.esPersonal;

  const cargar = async () => {
    try {
      setCargando(true);
      const lista = await grupoService.misGrupos();
      setGrupos(lista);
      const enLista = lista.find((g) => g.grupoId === grupoActivo?.grupoId);

      // NUEVO (damc2): si te sacaron del grupo activo, pasas a "Mis gastos"
      if (grupoActivo && !enLista) {
        await cambiarGrupo(lista.find((g) => g.esPersonal) ?? (await grupoService.personal()));
        setMiembros([]);
        navigation.navigate('Tabs', { screen: 'Home' });
        avisar('Ya no estás en este grupo', `El administrador te sacó de "${grupoActivo.nombreGrupo}". Ahora estás en Mis gastos.`);
        return;
      }

      // NUEVO (damc2): si cambió tu rol, el nombre o la descripción, se actualiza el grupo activo
      if (
        enLista &&
        (enLista.rol !== grupoActivo?.rol ||
          enLista.nombreGrupo !== grupoActivo?.nombreGrupo ||
          (enLista.descripcion ?? null) !== (grupoActivo?.descripcion ?? null))
      ) {
        await cambiarGrupo(enLista);
      }

      if (enLista) {
        const [resumen, gastos] = await Promise.all([gastoService.obtenerResumenGrupo(), gastoService.listarGastos()]);
        setMiembros(resumen.miembros);
        setTotales({
          gastado: gastos.reduce((suma, g) => suma + g.montoTotal, 0),
          gastos: gastos.length,
        });
        setCuentas(Object.fromEntries((resumen.cuentas ?? []).map((c) => [c.usuarioId, c.monto])));
      } else setMiembros([]);
    } catch (error) {
      console.error('Error al cargar grupos:', error);
    } finally {
      setCargando(false);
    }
  };
  const refresco = useRefresco(cargar); // NUEVO (mig2): ya no se activa solo al volver a la pantalla

  useFocusEffect(
    useCallback(() => {
      setHoja(null);
      cargar();
    }, [grupoActivo?.grupoId])
  );

  const actual = grupos.find((g) => g.grupoId === grupoActivo?.grupoId);
  const personalActivo = !!grupoActivo?.esPersonal;

  // NUEVO (mig4): invitar con un ícono arriba a la derecha
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: personalActivo ? undefined : () => <BotonEncabezado icono="person-add-outline" texto="Invitar" etiqueta="Invitar con enlace o QR" onPress={() => setHoja('invitar')} />,
    });
  }, [navigation, personalActivo]);

  const abrir = (h: HojaAbierta) => {
    if (h === 'editar' && grupoActivo) {
      setNombreEditar(grupoActivo.nombreGrupo);
      setDescripcionEditar(grupoActivo.descripcion ?? '');
    }
    setHoja(h);
  };

  // NUEVO (damc2, CAMBIO mig4: se abre con el lápiz, en una hoja)
  const guardarEdicion = async () => {
    if (!grupoActivo) return;
    const nombre = nombreEditar.trim();
    if (!nombre) return;
    const descripcion = descripcionEditar.trim() || null;
    try {
      setGuardando(true);
      await grupoService.actualizar(grupoActivo.grupoId, nombre, descripcion);
      await cambiarGrupo({ ...grupoActivo, nombreGrupo: nombre, descripcion });
      setGrupos((prev) => prev.map((g) => (g.grupoId === grupoActivo.grupoId ? { ...g, nombreGrupo: nombre, descripcion } : g)));
      setHoja(null);
    } catch (error) {
      avisar('No se pudo guardar', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  // NUEVO (mig4): texto de deuda para los avisos de salir y expulsar
  const avisoDeuda = (quien: string, monto: number) =>
    monto > 0 ? `\n\n${quien} ${formatMoney(monto)} en este grupo. Esa deuda se queda registrada aquí.` : '';

  // NUEVO (damc2, CAMBIO mig4: avisa la deuda y aclara que el admin queda como miembro)
  const administrarMiembro = async (m: MiembroGrupo) => {
    if (!grupoActivo) return;
    const opcion = await elegirOpcion(m.nombreCompleto, '¿Qué quieres hacer?', [
      { text: 'Hacer administrador' },
      { text: 'Sacar del grupo', destructive: true },
    ]);
    if (opcion === 0) {
      const ok = await confirmar(
        'Hacer administrador',
        `${m.nombreCompleto} será el administrador del grupo y tú quedarás como miembro.`,
        'Cambiar'
      );
      if (!ok) return;
      try {
        await grupoService.transferirAdministracion(grupoActivo.grupoId, m.usuarioId);
        await cargar();
      } catch (error) {
        avisar('No se pudo cambiar', mensajeDeError(error, 'Intenta de nuevo.'));
      }
    }
    if (opcion === 1) {
      const ok = await confirmar(
        'Sacar del grupo',
        `${m.nombreCompleto} ya no verá los gastos de "${grupoActivo.nombreGrupo}".` +
          avisoDeuda('Aún debe', m.deudaPendiente ?? 0),
        'Sacar',
        true
      );
      if (!ok) return;
      try {
        await grupoService.expulsarMiembro(grupoActivo.grupoId, m.usuarioId);
        await cargar();
      } catch (error) {
        avisar('No se pudo sacar', mensajeDeError(error, 'Intenta de nuevo.'));
      }
    }
  };

  // NUEVO (damc2, CAMBIO mig4): si eres el único admin, primero eliges quién se queda a cargo
  const salirDelGrupo = async () => {
    if (!grupoActivo) return;
    const otrosMiembros = miembros.filter((m) => m.usuarioId !== user?.usuarioId);
    const hayOtroAdmin = otrosMiembros.some((m) => m.rol === 'Admin');
    let nuevoAdmin: MiembroGrupo | null = null;

    if (esAdmin && !hayOtroAdmin && otrosMiembros.length > 0) {
      const i = await elegirOpcion(
        '¿Quién queda a cargo?',
        'Eres el único administrador. Elige a quién le pasas el grupo antes de salir.',
        otrosMiembros.map((m) => ({ text: m.nombreCompleto }))
      );
      if (i < 0) return;
      nuevoAdmin = otrosMiembros[i];
    }

    const ok = await confirmar(
      'Salir del grupo',
      `Ya no verás los gastos de "${grupoActivo.nombreGrupo}".` +
        (nuevoAdmin ? ` ${nuevoAdmin.nombreCompleto} quedará como administrador.` : '') +
        avisoDeuda('Aún debes', actual?.deudaPendiente ?? 0),
      'Salir',
      true
    );
    if (!ok) return;

    try {
      if (nuevoAdmin) await grupoService.transferirAdministracion(grupoActivo.grupoId, nuevoAdmin.usuarioId);
      await grupoService.salir(grupoActivo.grupoId);
      // Al cambiar de grupo la pantalla se vuelve a cargar sola
      await cambiarGrupo(grupos.find((g) => g.esPersonal) ?? (await grupoService.personal()));
      // CAMBIO (mig4): esta pantalla es del grupo, así que se regresa a Inicio (ahí sale "Estás en Mis gastos")
      navigation.navigate('Tabs', { screen: 'Home' });
    } catch (error) {
      avisar('No se pudo salir', mensajeDeError(error, 'Intenta de nuevo.'));
    }
  };

  return (
    <FormScroll
      style={styles.container}
      contentContainerStyle={{ paddingTop: 8, paddingBottom: 40 }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl {...refresco} tintColor={colors.blue} />}
    >
      {grupoActivo ? (
        <>
          {/* 1. Encabezado del grupo, como en WhatsApp */}
          <FadeIn style={styles.cabecera}>
            <IconTile icon={personalActivo ? 'person' : iconoGrupo(grupoActivo.uso)} tint="blue" size={88} />
            <View style={styles.nombreFila}>
              <Text style={styles.nombre} numberOfLines={2} accessibilityRole="header">
                {grupoActivo.nombreGrupo}
              </Text>
              {esAdmin ? (
                <Pressable onPress={() => abrir('editar')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Editar el grupo" style={styles.lapiz}>
                  <Ionicons name="pencil" size={17} color={colors.blue} />
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.detalle}>
              {personalActivo ? 'Solo tú' : `${plantillaDe(grupoActivo.uso)?.titulo ?? 'Grupo'} · ${plural(miembros.length || actual?.totalMiembros || 1, 'miembro')}`}
            </Text>
            {grupoActivo.descripcion?.trim() ? (
              <Text style={styles.descripcion} numberOfLines={3}>
                {grupoActivo.descripcion}
              </Text>
            ) : null}
          </FadeIn>

          {/* NUEVO (mig4): resumen del grupo */}
          {!personalActivo && totales ? (
            <FadeIn index={1} style={[styles.resumen, softShadow]}>
              <View style={styles.resumenFila}>
                <Dato etiqueta="Gastado" valor={formatMoney(totales.gastado)} />
                <Dato etiqueta="Gastos" valor={String(totales.gastos)} />
              </View>
            </FadeIn>
          ) : null}

          {/* NUEVO (mig4): el admin puede cambiar para qué es el grupo (la plantilla) */}
          {!personalActivo && esAdmin ? (
            <Section index={1}>
              <Row
                icon={iconoGrupo(grupoActivo.uso)}
                tint="blue"
                title="Para qué es"
                value={plantillaDe(grupoActivo.uso)?.titulo ?? 'Sin elegir'}
                onPress={() => abrir('uso')}
              />
            </Section>
          ) : null}

          {/* 2. Miembros */}
          {!personalActivo ? (
            <Section title={plural(miembros.length || actual?.totalMiembros || 1, 'miembro')} index={1}>
              {miembros.map((m) => {
                const tocable = esAdmin && m.usuarioId !== user?.usuarioId && m.rol !== 'Admin';
                const yo = m.usuarioId === user?.usuarioId;
                // Neto contigo: + te debe, − le debes. Para ti, la suma de todas tus cuentas.
                const neto = yo ? Object.values(cuentas).reduce((a, b) => a + b, 0) : cuentas[m.usuarioId] ?? 0;
                const subtitulo = yo
                  ? neto > 0.005 ? `Te deben ${formatMoney(neto)}` : neto < -0.005 ? `Debes ${formatMoney(-neto)}` : 'Estás al corriente'
                  : neto > 0.005 ? `Te debe ${formatMoney(neto)}` : neto < -0.005 ? `Le debes ${formatMoney(-neto)}` : 'A mano contigo';
                return (
                  <Row
                    key={m.usuarioId}
                    left={<Avatar nombre={m.nombreCompleto} size={40} />}
                    title={yo ? 'Tú' : m.nombreCompleto}
                    subtitle={subtitulo}
                    right={m.rol === 'Admin' ? <Text style={styles.admin}>Administrador</Text> : undefined}
                    onPress={tocable ? () => administrarMiembro(m) : undefined}
                    chevron={false}
                    hint={tocable ? 'Abre las opciones para este miembro' : undefined}
                  />
                );
              })}
            </Section>
          ) : null}
        </>
      ) : null}

      {/* 3. Salir, solo y al final */}
      {grupoActivo && !personalActivo ? (
        <Section index={2}>
          <Row icon="log-out-outline" tint="red" title="Salir del grupo" destructive chevron={false} onPress={salirDelGrupo} hint="Pide confirmación antes de salir" />
        </Section>
      ) : null}

      {/* NUEVO (mig4): hojas que suben desde abajo */}
      <HojaUso visible={hoja === 'uso'} grupo={grupoActivo} onListo={() => setHoja(null)} textoOmitir="Cancelar" />
      <Hoja visible={hoja === 'editar'} titulo="Editar grupo" onCerrar={() => setHoja(null)}>
        <CampoHoja etiqueta="Nombre del grupo" value={nombreEditar} onChangeText={setNombreEditar} maxLength={100} />
        <CampoHoja etiqueta="Descripción (opcional)" value={descripcionEditar} onChangeText={setDescripcionEditar} maxLength={300} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
        <Button title="Guardar" onPress={guardarEdicion} loading={guardando} disabled={!nombreEditar.trim()} />
      </Hoja>

      {grupoActivo && !personalActivo ? (
        <HojaInvitar
          visible={hoja === 'invitar'}
          grupoId={grupoActivo.grupoId}
          nombreGrupo={grupoActivo.nombreGrupo}
          codigo={grupoActivo.codigoInvitacion}
          onCerrar={() => setHoja(null)}
        />
      ) : null}
    </FormScroll>
  );
}

const Dato = ({ etiqueta, valor }: { etiqueta: string; valor: string }) => (
  <View style={{ flex: 1 }}>
    <Text style={styles.datoEtiqueta}>{etiqueta}</Text>
    <Text style={styles.datoValor} numberOfLines={1} adjustsFontSizeToFit>{valor}</Text>
  </View>
);

const styles = StyleSheet.create({
  resumen: { marginHorizontal: 16, marginBottom: 24, padding: 16, gap: 14, borderRadius: 18, backgroundColor: colors.card },
  resumenFila: { flexDirection: 'row', gap: 8 },
  resumenNota: { ...type.footnote, color: colors.secondaryLabel },
  datoEtiqueta: { ...type.footnote, color: colors.secondaryLabel, fontWeight: '600' },
  datoValor: { ...type.title3, color: colors.label, marginTop: 2, fontVariant: ['tabular-nums'] },
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  cabecera: { alignItems: 'center', paddingHorizontal: 24, paddingBottom: 28 },
  nombreFila: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, maxWidth: '100%' },
  nombre: { ...type.title2, color: colors.label, textAlign: 'center', flexShrink: 1 },
  lapiz: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.tertiaryFill, alignItems: 'center', justifyContent: 'center' },
  detalle: { ...type.subhead, color: colors.secondaryLabel, marginTop: 4 },
  descripcion: { ...type.subhead, color: colors.label, textAlign: 'center', marginTop: 10 },
  admin: { ...type.caption, color: colors.blue, backgroundColor: colors.blue + '1A', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
});
