import { useRefresco } from '../utils/refresco';
import React, { useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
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
export default function GroupsScreen() {
  const salidaVoluntaria = useRef(false);
  const { user, grupoActivo, cambiarGrupo } = useAuth();
  const navigation = useNavigation<any>();

  const [grupos, setGrupos] = useState<MiGrupo[]>([]);
  const [miembros, setMiembros] = useState<MiembroGrupo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [abierto, setAbierto] = useState<'crear' | 'unirse' | null>(null);
  const [nombreNuevo, setNombreNuevo] = useState('');
  const [codigo, setCodigo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [editandoGrupo, setEditandoGrupo] = useState(false);
  const [nombreGrupoEditar, setNombreGrupoEditar] = useState('');
  const [descripcionEditar, setDescripcionEditar] = useState('');

    console.log('ROLES:', {
    rolGrupo: grupoActivo?.rol,
    rolUsuario: user?.usuarioId,
});
const administrarMiembro = async (miembro: MiembroGrupo) => {
  if (
    grupoActivo?.rol !== 'Admin' ||
    miembro.usuarioId === user?.usuarioId ||
    miembro.rol === 'Admin'
  ) {
    return;
  }

  const opcion = await elegirOpcion(
    'Administrar miembro',
    `¿Qué deseas hacer con ${miembro.nombreCompleto}?`,
    [
      { text: 'Transferir administración' },
      { text: 'Expulsar del grupo', destructive: true },
    ]
  );

  if (opcion === 0) {
    const transferir = await confirmar(
      'Transferir administración',
      `¿Deseas convertir a ${miembro.nombreCompleto} en administrador?`,
      'Transferir'
    );

    if (!transferir) return;

    try {
      await grupoService.transferirAdministracion(
        grupoActivo.grupoId,
        miembro.usuarioId
      );
      await cargar();
      avisar('Administración transferida', 'El cambio se realizó correctamente.');
    } catch (error:any) {
        console.error('ERROR AL TRANSFERIR:', {
    url: error.config?.baseURL + error.config?.url,
    metodo: error.config?.method,
    estado: error.response?.status,
    respuesta: error.response?.data,
  });
      avisar('Error', mensajeDeError(error, 'No se pudo transferir la administración.'));
    }
  }

  if (opcion === 1) {
    const expulsar = await confirmar(
      'Expulsar miembro',
      `¿Estás seguro de que deseas expulsar a ${miembro.nombreCompleto} del grupo?`,
      'Expulsar',
      true
    );

    if (!expulsar) return;

    try {
      await grupoService.expulsarMiembro(
        grupoActivo.grupoId,
        miembro.usuarioId
      );
      await cargar();
      avisar('Miembro expulsado', 'El miembro se eliminó del grupo correctamente.');
    } catch (error) {
      avisar('Error', mensajeDeError(error, 'No se pudo expulsar al miembro.'));
    }
  }
};


  const cargar = async () => {
    try {
      setCargando(true);
      const listaGrupos = await grupoService.misGrupos();

  console.log('ROLES DEL SERVIDOR:', listaGrupos.map(g => ({
    grupoId: g.grupoId,
    nombre: g.nombreGrupo,
    rol: g.rol,
    })));

    setGrupos(listaGrupos);
    
    const grupoActualizado = listaGrupos.find(
  g => g.grupoId === grupoActivo?.grupoId
  );
    
    // Si el usuario ya no pertenece al grupo activo,
// cambiarlo automáticamente a su grupo personal.
  
  
  if (grupoActivo && !grupoActualizado) {
    const nombreGrupoAnterior = grupoActivo.nombreGrupo;

    const fueSalidaVoluntaria = salidaVoluntaria.current;
    salidaVoluntaria.current = false;

    const grupoPersonal =
      listaGrupos.find(g => g.esPersonal) ??
      await grupoService.personal();

    await cambiarGrupo(grupoPersonal);
    setMiembros([]);

    if (!fueSalidaVoluntaria) {
      avisar(
        'Ya no formas parte de este grupo',
        `Es posible que hayas sido expulsado de "${nombreGrupoAnterior}". Ahora estás en Mis gastos.`
      );
    }

  return;
}


    if (
    grupoActualizado &&
    (
      grupoActualizado.rol !== grupoActivo?.rol ||
      grupoActualizado.nombreGrupo !== grupoActivo?.nombreGrupo ||
      grupoActualizado.descripcion !== grupoActivo?.descripcion
    )
  ) {
    await cambiarGrupo(grupoActualizado);
  }

setMiembros(grupoActualizado
  ? (await gastoService.obtenerResumenGrupo()).miembros
  : []
);
    } catch (error) {
      console.error('Error al cargar grupos:', error);
    } finally {
      setCargando(false);
    }
  };
  const refresco = useRefresco(cargar); // NUEVO (mig2): ya no se activa solo al volver a la pantalla

  useFocusEffect(
    useCallback(() => {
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

    const guardarEdicionGrupo = async () => {
    if (!grupoActivo) return;

    if (!nombreGrupoEditar.trim()) {
      return avisar('Falta el nombre', 'El nombre del grupo es obligatorio.');
    }

    try {
      setGuardando(true);

      const nombre = nombreGrupoEditar.trim();
      const descripcion = descripcionEditar.trim() || null;

      await grupoService.actualizar(
        grupoActivo.grupoId,
        nombre,
        descripcion
      );

      const grupoActualizado = {
        ...grupoActivo,
        nombreGrupo: nombre,
        descripcion,
      };

      await cambiarGrupo(grupoActualizado);

        setGrupos(prev =>
        prev.map(g =>
        g.grupoId === grupoActivo.grupoId
        ? {
          ...g,
          nombreGrupo: nombre,
          descripcion,
          }
        : g
    )
  );

      setEditandoGrupo(false);

      avisar('Grupo actualizado', 'Los cambios se guardaron correctamente.');
    } catch (error) {
      avisar(
        'No se pudo actualizar',
        mensajeDeError(error, 'Intenta de nuevo.')
      );
    } finally {
      setGuardando(false);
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
            {grupoActivo.esPersonal ? <IconTile icon="wallet" tint="blue" size={64} /> : <Avatar nombre={grupoActivo.nombreGrupo} size={64} />}
            <Text style={styles.actualEtiqueta}>ESTÁS EN</Text>
            
            <Text style={styles.actualNombre} numberOfLines={2}>
              {grupoActivo.nombreGrupo}
            </Text>

            {grupoActivo.descripcion?.trim() ? (
              <Text
                style={[
                  styles.actualDetalle,
                  {
                    textAlign: 'center',
                    marginTop: 6,
                    marginBottom: 4,
                  },
                ]}
                numberOfLines={3}
              >
                {grupoActivo.descripcion}
              </Text>
            ) : null}

            <Text style={[styles.actualDetalle, { marginTop: 0 }]}>
              {grupoActivo.esPersonal
                ? 'Solo tú · tus gastos personales'
                : `${nombreRol(grupoActivo.rol)} · ${plural(miembros.length || actual?.totalMiembros || 1, 'miembro')}`}
            </Text>

            {actual && !grupoActivo.esPersonal ? (
              <Text style={[styles.actualDeuda, { color: actual.deudaPendiente > 0 ? colors.red : colors.green }]}>
                {actual.deudaPendiente > 0 ? `Debes ${formatMoney(actual.deudaPendiente)}` : 'Estás al corriente'}
              </Text>
            ) : null}
          </FadeIn>

          {/* 2. Invitar (en "Mis gastos" no se invita a nadie) */}
          {!grupoActivo.esPersonal ? (
          <Section title="Invitar al grupo" index={1} footer="Quien tenga este código puede unirse desde “Unirme con un código”.">
            <View style={styles.invitar}>
              <View style={{ flex: 1 }}>
                <Text style={styles.codigoEtiqueta}>Código de invitación</Text>
                <Text style={styles.codigo} selectable>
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

          {/* 3. Miembros */}
          {miembros.length > 0 && !grupoActivo.esPersonal ? (
            <Section title={`Miembros (${miembros.length})`} index={2}>
              {miembros.map((m) => (
                <Row
                  key={m.usuarioId}
                  onPress={
                  grupoActivo?.rol === 'Admin' &&
                  m.usuarioId !== user?.usuarioId &&
                  m.rol !== 'Admin'
                  ? () => administrarMiembro(m)
                : undefined
                }
                  left={<Avatar nombre={m.nombreCompleto} size={34} />}
                  title={m.usuarioId === user?.usuarioId ? `${m.nombreCompleto} (tú)` : m.nombreCompleto}
                  value={nombreRol(m.rol)}
                  valueColor={m.rol === 'Admin' ? colors.blue : undefined}
                />
              ))}
            </Section>
          ) : null}
          
      {!grupoActivo?.esPersonal && (
  <Section title="Opciones del grupo" index={3}>
    {grupoActivo.rol === 'Admin' && (
  <>
    <Row
      title="Editar grupo"
      subtitle="Cambiar el nombre o la descripción"
      icon="create-outline"
      onPress={() => {
        if (!editandoGrupo) {
          setNombreGrupoEditar(grupoActivo.nombreGrupo);
          setDescripcionEditar(grupoActivo.descripcion ?? '');
        }
        setEditandoGrupo(!editandoGrupo);
      }}
    />

    {editandoGrupo && (
      <View style={styles.form}>
        <Field
          label="Nombre del grupo"
          value={nombreGrupoEditar}
          onChangeText={setNombreGrupoEditar}
          placeholder="Nombre del grupo"
          maxLength={100}
        />

        <Field
          label="Descripción (opcional)"
          value={descripcionEditar}
          onChangeText={setDescripcionEditar}
          placeholder="Describe brevemente el grupo"
          maxLength={300}
          multiline
        />

        <View style={styles.formBtn}>
          <Button
            title="Cancelar"
            variant="gray"
            onPress={() => setEditandoGrupo(false)}
          />
          <Button
            title="Guardar cambios"
            onPress={guardarEdicionGrupo}
            loading={guardando}
          />
        </View>
      </View>
    )}
  </>
)}
    <Row
      title="Salir del grupo"
      subtitle="Dejarás de formar parte de este grupo"
      icon="log-out"
      destructive
      onPress={async () => {
        const salir = await confirmar(
          'Salir del grupo',
          '¿Estás seguro de que deseas salir? Luego de esto ya no tendrás acceso a los gastos del grupo.',
          'Salir',
          true
        );

        if (!salir) return;

      try {
        salidaVoluntaria.current = true;
        await grupoService.salir(grupoActivo.grupoId);

        await cambiarGrupo(await grupoService.personal());

        avisar(
        'Has salido del grupo',
        'Tu membresía se eliminó correctamente.'
      );

  await cargar();
}
        
        catch (error) {
          salidaVoluntaria.current = false;

          avisar(
            'No se pudo salir del grupo correctamente',
            mensajeDeError(error, 'No fue posible salir del grupo.')
          );
        }
      }}
    />
  </Section>
)}

        </>
      ) : null}

      {/* 4. Cambiar de grupo */}
      {otros.length > 0 ? (
        <Section title={grupoActivo?.esPersonal ? 'Mis grupos' : 'Cambiar de grupo'} index={3} footer="Toca uno para pasarte a él. La app mostrará sus gastos.">
          {otros.map((g) => (
            g.esPersonal ? (
              <Row key={g.grupoId} left={<IconTile icon="wallet" tint="blue" size={38} />} title={g.nombreGrupo} subtitle="Solo tú · tus gastos personales" onPress={() => seleccionar(g)} />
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
  actualDetalle: { ...type.subhead, color: colors.secondaryLabel, marginTop: 4 },
  actualDeuda: { ...type.subhead, fontWeight: '600', marginTop: 6 },
  invitar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  codigoEtiqueta: { ...type.footnote, color: colors.secondaryLabel },
  codigo: { fontSize: 28, fontWeight: '700', letterSpacing: 4, color: colors.label, fontVariant: ['tabular-nums'], marginTop: 2 },
  form: { paddingHorizontal: 16, paddingBottom: 14, gap: 10 },
  formBtn: { alignSelf: 'flex-end' },
});
