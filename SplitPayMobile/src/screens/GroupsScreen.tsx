import { useRefresco } from '../utils/refresco';
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, RefreshControl, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { gastoService } from '../services/gastoService';
import { MiGrupo } from '../types/grupos';
import { MiembroGrupo } from '../types/gastos';
import { Section, Row, Button, Avatar, FadeIn, IconTile } from '../components/IOS';
import { FormScroll } from '../components/Teclado'; // NUEVO (mig3): el teclado no tapa los campos
import { Hoja, CampoHoja } from '../components/Hoja';
import { HojaInvitar } from '../components/HojaInvitar';
import { colors, type, formatMoney } from '../theme/ios';
import { avisar, confirmar, elegirOpcion, mensajeDeError } from '../utils/alerta';
import { nombreRol, plural } from '../utils/textos';
import { tokenDeEnlace } from '../utils/invitacion';

// Multigrupo: ver todos mis grupos, cambiar el grupo activo, crear uno nuevo o unirme con código.
// NUEVO (mig2): "Mis gastos" (sin grupo) aparece como una opción más; ahí no hay código ni miembros.
// NUEVO (damc2): editar el grupo, salir, expulsar y pasar la administración.
// CAMBIO (mig4): se ve como la información de un grupo en WhatsApp:
//   1. Encabezado: foto, nombre con lápiz (admin), "Grupo · n miembros" y descripción.
//   2. Miembros: primero "Invitar con enlace o QR" y luego cada persona.
//   3. Otros grupos, Nuevo grupo y Unirme a un grupo (cada uno abre una hoja desde abajo).
//   4. "Salir del grupo", solo y al final.
//   Al tocar un miembro, el admin ve qué puede hacer; antes de salir o expulsar se avisa si hay deuda,
//   y si eres el único admin primero eliges quién se queda a cargo.
type HojaAbierta = 'crear' | 'unirse' | 'editar' | 'invitar' | null;

export default function GroupsScreen() {
  const { user, grupoActivo, cambiarGrupo } = useAuth();
  const navigation = useNavigation<any>();

  const [grupos, setGrupos] = useState<MiGrupo[]>([]);
  const [miembros, setMiembros] = useState<MiembroGrupo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [hoja, setHoja] = useState<HojaAbierta>(null); // NUEVO (mig4)
  const [texto, setTexto] = useState(''); // nombre del grupo nuevo, o código / enlace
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

      setMiembros(enLista ? (await gastoService.obtenerResumenGrupo()).miembros : []);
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
  const otros = grupos.filter((g) => g.grupoId !== grupoActivo?.grupoId);
  const tienePersonal = grupos.some((g) => g.esPersonal);

  const abrir = (h: HojaAbierta) => {
    setTexto('');
    if (h === 'editar' && grupoActivo) {
      setNombreEditar(grupoActivo.nombreGrupo);
      setDescripcionEditar(grupoActivo.descripcion ?? '');
    }
    setHoja(h);
  };

  // NUEVO (mig2): abre (o crea la primera vez) "Mis gastos"
  const abrirPersonal = async () => {
    try {
      setGuardando(true);
      await irAlGrupo(await grupoService.personal());
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  // CAMBIO (mig4): al elegir, crear o unirse a un grupo se va a su pantalla principal
  const irAlGrupo = async (g: MiGrupo) => {
    await cambiarGrupo(g);
    navigation.navigate('Tabs', { screen: 'Home' });
  };

  // CAMBIO (mig4): se crea desde una hoja y lleva directo al grupo nuevo
  const crear = async () => {
    if (!texto.trim()) return;
    try {
      setGuardando(true);
      const g = await grupoService.crearGrupo(texto.trim());
      setHoja(null);
      await irAlGrupo(g);
    } catch (error) {
      avisar('No se pudo crear', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  // CAMBIO (mig4): acepta el código o un enlace de invitación pegado
  const unirse = async () => {
    if (!texto.trim()) return;
    try {
      setGuardando(true);
      const token = tokenDeEnlace(texto);
      const g = token ? await grupoService.unirseEnlace(token) : await grupoService.unirse(texto.trim());
      setHoja(null);
      await irAlGrupo(g);
    } catch (error) {
      avisar('No se pudo unir', mensajeDeError(error, 'Revisa el código o el enlace.'));
    } finally {
      setGuardando(false);
    }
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
      avisar('Saliste del grupo', 'Ahora estás en Mis gastos.');
    } catch (error) {
      avisar('No se pudo salir', mensajeDeError(error, 'Intenta de nuevo.'));
    }
  };

  const personalActivo = !!grupoActivo?.esPersonal;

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
            {personalActivo ? <IconTile icon="person" tint="blue" size={88} /> : <Avatar nombre={grupoActivo.nombreGrupo} size={88} />}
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
              {personalActivo ? 'Solo tú' : `Grupo · ${plural(miembros.length || actual?.totalMiembros || 1, 'miembro')}`}
            </Text>
            {grupoActivo.descripcion?.trim() ? (
              <Text style={styles.descripcion} numberOfLines={3}>
                {grupoActivo.descripcion}
              </Text>
            ) : null}
          </FadeIn>

          {/* 2. Miembros: primero invitar, luego cada persona */}
          {!personalActivo ? (
            <Section title={plural(miembros.length || actual?.totalMiembros || 1, 'miembro')} index={1}>
              <Row
                left={<View style={styles.circulo}><Ionicons name="link" size={20} color="#FFFFFF" /></View>}
                title="Invitar con enlace o QR"
                onPress={() => setHoja('invitar')}
                chevron={false}
              />
              {miembros.map((m) => {
                const tocable = esAdmin && m.usuarioId !== user?.usuarioId && m.rol !== 'Admin';
                const deuda = m.deudaPendiente ?? 0;
                return (
                  <Row
                    key={m.usuarioId}
                    left={<Avatar nombre={m.nombreCompleto} size={40} />}
                    title={m.usuarioId === user?.usuarioId ? 'Tú' : m.nombreCompleto}
                    subtitle={(esAdmin || m.usuarioId === user?.usuarioId) && deuda > 0 ? `Debe ${formatMoney(deuda)}` : undefined}
                    right={m.rol === 'Admin' ? <Text style={styles.admin}>Admin</Text> : undefined}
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

      {/* 3. Otros grupos */}
      {otros.length > 0 ? (
        <Section title="Otros grupos" index={2}>
          {otros.map((g) => (
            <Row
              key={g.grupoId}
              left={g.esPersonal ? <IconTile icon="person" tint="blue" size={40} /> : <Avatar nombre={g.nombreGrupo} size={40} />}
              title={g.nombreGrupo}
              subtitle={g.esPersonal ? 'Solo tú' : g.deudaPendiente > 0 ? `Debes ${formatMoney(g.deudaPendiente)}` : nombreRol(g.rol)}
              onPress={() => irAlGrupo(g)}
            />
          ))}
        </Section>
      ) : null}

      <Section index={3}>
        <Row icon="add" tint="blue" title="Nuevo grupo" onPress={() => abrir('crear')} chevron={false} />
        <Row icon="qr-code-outline" tint="blue" title="Unirme a un grupo" onPress={() => abrir('unirse')} chevron={false} />
        {!cargando && !tienePersonal ? <Row icon="person" tint="blue" title="Llevar solo mis gastos" onPress={abrirPersonal} chevron={false} /> : null}
      </Section>

      {/* 4. Salir, solo y al final */}
      {grupoActivo && !personalActivo ? (
        <Section index={4}>
          <Row icon="log-out-outline" tint="red" title="Salir del grupo" destructive chevron={false} onPress={salirDelGrupo} hint="Pide confirmación antes de salir" />
        </Section>
      ) : null}

      {/* NUEVO (mig4): hojas que suben desde abajo */}
      <Hoja visible={hoja === 'crear'} titulo="Nuevo grupo" onCerrar={() => setHoja(null)}>
        <CampoHoja etiqueta="Nombre del grupo" value={texto} onChangeText={setTexto} maxLength={100} autoFocus onSubmitEditing={crear} returnKeyType="done" />
        <Button title="Crear" onPress={crear} loading={guardando} disabled={!texto.trim()} />
      </Hoja>

      <Hoja visible={hoja === 'unirse'} titulo="Unirme a un grupo" onCerrar={() => setHoja(null)}>
        <CampoHoja etiqueta="Código o enlace" value={texto} onChangeText={setTexto} autoCapitalize="none" autoCorrect={false} autoFocus onSubmitEditing={unirse} returnKeyType="go" />
        <Button title="Unirme" onPress={unirse} loading={guardando} disabled={!texto.trim()} />
      </Hoja>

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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  cabecera: { alignItems: 'center', paddingHorizontal: 24, paddingBottom: 28 },
  nombreFila: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, maxWidth: '100%' },
  nombre: { ...type.title2, color: colors.label, textAlign: 'center', flexShrink: 1 },
  lapiz: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.tertiaryFill, alignItems: 'center', justifyContent: 'center' },
  detalle: { ...type.subhead, color: colors.secondaryLabel, marginTop: 4 },
  descripcion: { ...type.subhead, color: colors.label, textAlign: 'center', marginTop: 10 },
  circulo: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  admin: { ...type.caption, color: colors.blue, backgroundColor: colors.blue + '1A', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
});
