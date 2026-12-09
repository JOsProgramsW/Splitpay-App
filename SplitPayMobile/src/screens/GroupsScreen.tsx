import { useRefresco } from '../utils/refresco';
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { grupoService } from '../services/grupoService';
import { gastoService } from '../services/gastoService';
import { MiGrupo } from '../types/grupos';
import { MiembroGrupo } from '../types/gastos';
import { Section, Row, Field, Button, Avatar, FadeIn, IconTile } from '../components/IOS';
import { FormScroll } from '../components/Teclado'; // NUEVO (mig3): el teclado no tapa los campos
import { colors, type, formatMoney, radius, softShadow } from '../theme/ios';
import { avisar, confirmar, elegirOpcion, mensajeDeError } from '../utils/alerta';
import { nombreRol, plural, compartirCodigo } from '../utils/textos';

// Multigrupo: ver todos mis grupos, cambiar el grupo activo, crear uno nuevo o unirme con código.
// CAMBIO (mig2, frontend): la pantalla se reorganizó para que se entienda de un vistazo:
//   1. "Grupo actual": en qué grupo estás, tu rol y cuántos son.
//   2. "Invitar": el código grande con botón para compartirlo.
//   3. "Miembros": quién está en el grupo y quién es administrador.
//   4. "Cambiar de grupo": tus otros grupos, con lo que debes en cada uno.
//   5. "Agregar un grupo": crear o unirse; cada opción se abre al tocarla (antes los dos formularios estaban siempre abiertos).
// NUEVO (mig2): "Mis gastos" (sin grupo) aparece como una opción más; ahí no hay código ni miembros.
// NUEVO (damc2): editar el grupo, salir, expulsar y pasar la administración.
// CAMBIO (mig4): "Editar" está en la tarjeta del grupo y "Salir del grupo" va solo, hasta abajo.
//   Al tocar un miembro, el admin ve qué puede hacer; antes de salir o expulsar se avisa si hay deuda,
//   y si eres el único admin primero eliges quién se queda a cargo.
export default function GroupsScreen() {
  const { user, grupoActivo, cambiarGrupo } = useAuth();
  const navigation = useNavigation<any>();

  const [grupos, setGrupos] = useState<MiGrupo[]>([]);
  const [miembros, setMiembros] = useState<MiembroGrupo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [abierto, setAbierto] = useState<'crear' | 'unirse' | null>(null);
  const [nombreNuevo, setNombreNuevo] = useState('');
  const [codigo, setCodigo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [editando, setEditando] = useState(false); // NUEVO (damc2)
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
      setEditando(false);
      cargar();
    }, [grupoActivo?.grupoId])
  );

  const actual = grupos.find((g) => g.grupoId === grupoActivo?.grupoId);
  const otros = grupos.filter((g) => g.grupoId !== grupoActivo?.grupoId);
  const tienePersonal = grupos.some((g) => g.esPersonal);

  // NUEVO (mig2): abre (o crea la primera vez) "Mis gastos"
  const abrirPersonal = async () => {
    try {
      setGuardando(true);
      await cambiarGrupo(await grupoService.personal());
      navigation.goBack();
    } catch (error) {
      avisar('No se pudo', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  const seleccionar = async (g: MiGrupo) => {
    await cambiarGrupo(g);
    navigation.goBack();
  };

  const crear = async () => {
    if (!nombreNuevo.trim()) return avisar('Falta el nombre', 'Escribe cómo se llamará el grupo.');
    try {
      setGuardando(true);
      const g = await grupoService.crearGrupo(nombreNuevo.trim());
      setNombreNuevo('');
      setAbierto(null);
      await cambiarGrupo(g);
      avisar('Grupo creado', `Ya estás en "${g.nombreGrupo}". Comparte el código ${g.codigoInvitacion} para invitar a otros.`);
    } catch (error) {
      avisar('No se pudo crear', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  const unirse = async () => {
    if (!codigo.trim()) return avisar('Falta el código', 'Escribe el código que te compartieron.');
    try {
      setGuardando(true);
      const g = await grupoService.unirse(codigo.trim());
      setCodigo('');
      setAbierto(null);
      await cambiarGrupo(g);
      avisar('Listo', `Ahora eres parte de "${g.nombreGrupo}".`);
    } catch (error) {
      avisar('No se pudo unir', mensajeDeError(error, 'Revisa el código e intenta de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  // NUEVO (damc2, CAMBIO mig4: se abre desde la tarjeta): cambiar nombre y descripción
  const abrirEdicion = () => {
    if (!grupoActivo) return;
    setNombreEditar(grupoActivo.nombreGrupo);
    setDescripcionEditar(grupoActivo.descripcion ?? '');
    setEditando(true);
  };

  const guardarEdicion = async () => {
    if (!grupoActivo) return;
    const nombre = nombreEditar.trim();
    if (!nombre) return avisar('Falta el nombre', 'Escribe cómo se llamará el grupo.');
    const descripcion = descripcionEditar.trim() || null;
    try {
      setGuardando(true);
      await grupoService.actualizar(grupoActivo.grupoId, nombre, descripcion);
      await cambiarGrupo({ ...grupoActivo, nombreGrupo: nombre, descripcion });
      setGrupos((prev) => prev.map((g) => (g.grupoId === grupoActivo.grupoId ? { ...g, nombreGrupo: nombre, descripcion } : g)));
      setEditando(false);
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

  // Filas de "Agregar un grupo": cada opción se abre debajo de su fila
  const filasAgregar: React.ReactNode[] = [
    <Row key="crear" icon="add" tint="blue" title="Crear un grupo nuevo" subtitle="Serás el administrador" onPress={() => setAbierto(abierto === 'crear' ? null : 'crear')} />,
  ];
  if (abierto === 'crear') {
    filasAgregar.push(
      <View key="crear-form" style={styles.form}>
        <Field label="Nombre" placeholder="Ej. Viaje a Oaxaca" value={nombreNuevo} onChangeText={setNombreNuevo} maxLength={100} />
        <Button title="Crear grupo" size="medium" onPress={crear} loading={guardando} style={styles.formBtn} />
      </View>
    );
  }
  filasAgregar.push(
    <Row key="unirse" icon="enter-outline" tint="blue" title="Unirme con un código" subtitle="Alguien del grupo te lo comparte" onPress={() => setAbierto(abierto === 'unirse' ? null : 'unirse')} />
  );
  if (!cargando && !tienePersonal)
    filasAgregar.push(
      <Row key="personal" icon="wallet" tint="indigo" title="Llevar solo mis gastos" subtitle="Sin grupo: para organizar lo que gastas tú" onPress={abrirPersonal} />
    );
  if (abierto === 'unirse') {
    filasAgregar.push(
      <View key="unirse-form" style={styles.form}>
        <Field label="Código" placeholder="6 caracteres" autoCapitalize="characters" value={codigo} onChangeText={setCodigo} maxLength={10} />
        <Button title="Unirme" size="medium" onPress={unirse} loading={guardando} style={styles.formBtn} />
      </View>
    );
  }

  return (
    <FormScroll
      style={styles.container}
      contentContainerStyle={{ paddingTop: 12, paddingBottom: 40 }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl {...refresco} tintColor={colors.blue} />}
    >
      {grupoActivo ? (
        <>
          {/* 1. Grupo actual */}
          <FadeIn style={[styles.actual, softShadow]}>
            {grupoActivo.esPersonal ? <IconTile icon="wallet" tint="indigo" size={64} /> : <Avatar nombre={grupoActivo.nombreGrupo} size={64} />}
            <Text style={styles.actualEtiqueta}>ESTÁS EN</Text>
            <Text style={styles.actualNombre} numberOfLines={2} accessibilityRole="header">
              {grupoActivo.nombreGrupo}
            </Text>
            {/* NUEVO (damc2): descripción del grupo */}
            {grupoActivo.descripcion?.trim() ? (
              <Text style={styles.actualDescripcion} numberOfLines={3}>
                {grupoActivo.descripcion}
              </Text>
            ) : null}
            <Text style={styles.actualDetalle}>
              {grupoActivo.esPersonal
                ? 'Solo tú · tus gastos personales'
                : `${nombreRol(grupoActivo.rol)} · ${plural(miembros.length || actual?.totalMiembros || 1, 'miembro')}`}
            </Text>
            {actual && !grupoActivo.esPersonal ? (
              <Text style={[styles.actualDeuda, { color: actual.deudaPendiente > 0 ? colors.red : colors.green }]}>
                {actual.deudaPendiente > 0 ? `Debes ${formatMoney(actual.deudaPendiente)}` : 'Estás al corriente'}
              </Text>
            ) : null}
            {/* NUEVO (mig4): "Editar" junto al nombre, solo para el admin */}
            {esAdmin && !editando ? (
              <Button title="Editar" icon="create-outline" variant="tinted" size="small" onPress={abrirEdicion} style={styles.editar} />
            ) : null}
          </FadeIn>

          {/* NUEVO (damc2, CAMBIO mig4): se abre con "Editar" de la tarjeta */}
          {esAdmin && editando ? (
            <Section title="Editar grupo">
              <Field label="Nombre" placeholder="Nombre del grupo" value={nombreEditar} onChangeText={setNombreEditar} maxLength={100} />
              <Field label="Descripción" placeholder="Opcional" value={descripcionEditar} onChangeText={setDescripcionEditar} maxLength={300} multiline />
              <View style={styles.botones}>
                <Button title="Cancelar" variant="gray" size="medium" onPress={() => setEditando(false)} />
                <Button title="Guardar" size="medium" onPress={guardarEdicion} loading={guardando} />
              </View>
            </Section>
          ) : null}

          {/* 2. Invitar (en "Mis gastos" no se invita a nadie) */}
          {!grupoActivo.esPersonal ? (
          <Section title="Invitar al grupo" index={1} footer="Quien tenga este código puede unirse desde “Unirme con un código”.">
            <View style={styles.invitar}>
              <View style={{ flex: 1 }}>
                <Text style={styles.codigoEtiqueta}>Código de invitación</Text>
                <Text style={styles.codigo} selectable accessibilityLabel={`Código de invitación: ${grupoActivo.codigoInvitacion.split('').join(' ')}`}>
                  {grupoActivo.codigoInvitacion}
                </Text>
              </View>
              <Button
                title="Compartir"
                icon="share-outline"
                variant="tinted"
                size="medium"
                onPress={() => compartirCodigo(grupoActivo.nombreGrupo, grupoActivo.codigoInvitacion)}
              />
            </View>
          </Section>
          ) : null}

          {/* 3. Miembros. NUEVO (mig4): el admin ve cuánto debe cada quien y que puede tocarlos */}
          {miembros.length > 0 && !grupoActivo.esPersonal ? (
            <Section
              title={`Miembros (${miembros.length})`}
              index={2}
              footer={esAdmin && miembros.length > 1 ? 'Toca a un miembro para hacerlo administrador o sacarlo del grupo.' : undefined}
            >
              {miembros.map((m) => {
                const tocable = esAdmin && m.usuarioId !== user?.usuarioId && m.rol !== 'Admin';
                const deuda = m.deudaPendiente ?? 0;
                return (
                  <Row
                    key={m.usuarioId}
                    left={<Avatar nombre={m.nombreCompleto} size={34} />}
                    title={m.usuarioId === user?.usuarioId ? `${m.nombreCompleto} (tú)` : m.nombreCompleto}
                    subtitle={esAdmin && deuda > 0 ? `Debe ${formatMoney(deuda)}` : undefined}
                    value={nombreRol(m.rol)}
                    valueColor={m.rol === 'Admin' ? colors.blue : undefined}
                    onPress={tocable ? () => administrarMiembro(m) : undefined}
                    hint={tocable ? 'Abre las opciones para este miembro' : undefined}
                  />
                );
              })}
            </Section>
          ) : null}
        </>
      ) : null}

      {/* 4. Cambiar de grupo */}
      {otros.length > 0 ? (
        <Section title={grupoActivo?.esPersonal ? 'Mis grupos' : 'Cambiar de grupo'} index={3} footer="Toca uno para pasarte a él. La app mostrará sus gastos.">
          {otros.map((g) => (
            g.esPersonal ? (
              <Row key={g.grupoId} left={<IconTile icon="wallet" tint="indigo" size={38} />} title={g.nombreGrupo} subtitle="Solo tú · tus gastos personales" onPress={() => seleccionar(g)} />
            ) : (
            <Row
              key={g.grupoId}
              left={<Avatar nombre={g.nombreGrupo} size={38} />}
              title={g.nombreGrupo}
              subtitle={`${nombreRol(g.rol)} · ${plural(g.totalMiembros, 'miembro')}`}
              value={g.deudaPendiente > 0 ? `Debes ${formatMoney(g.deudaPendiente)}` : 'Al corriente'}
              valueColor={g.deudaPendiente > 0 ? colors.red : colors.green}
              onPress={() => seleccionar(g)}
            />
            )
          ))}
        </Section>
      ) : null}

      {/* 5. Agregar un grupo */}
      <Section title="Agregar un grupo" index={4}>
        {filasAgregar}
      </Section>

      {/* 6. NUEVO (damc2, CAMBIO mig4: va solo y al final, como en iOS) */}
      {grupoActivo && !grupoActivo.esPersonal ? (
        <Section index={5} footer="Tus gastos y pagos se quedan en el grupo como historial.">
          <Row icon="log-out-outline" tint="red" title="Salir del grupo" destructive chevron={false} onPress={salirDelGrupo} hint="Pide confirmación antes de salir" />
        </Section>
      ) : null}
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.groupedBackground },
  actual: {
    marginHorizontal: 16,
    marginBottom: 26,
    padding: 22,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.card + 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  actualEtiqueta: { ...type.caption, fontWeight: '600', color: colors.secondaryLabel, letterSpacing: 0.6, marginTop: 14 },
  actualNombre: { ...type.title2, color: colors.label, textAlign: 'center', marginTop: 2 },
  actualDescripcion: { ...type.subhead, color: colors.secondaryLabel, textAlign: 'center', marginTop: 6 }, // NUEVO (damc2)
  actualDetalle: { ...type.subhead, color: colors.secondaryLabel, marginTop: 4 },
  actualDeuda: { ...type.subhead, fontWeight: '600', marginTop: 6 },
  invitar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  codigoEtiqueta: { ...type.footnote, color: colors.secondaryLabel },
  codigo: { fontSize: 28, fontWeight: '700', letterSpacing: 4, color: colors.label, fontVariant: ['tabular-nums'], marginTop: 2 },
  form: { paddingHorizontal: 16, paddingBottom: 14, gap: 10 },
  formBtn: { alignSelf: 'flex-end' },
  editar: { marginTop: 14 }, // NUEVO (mig4)
  botones: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingHorizontal: 16, paddingVertical: 12 }, // NUEVO (mig4)
});
