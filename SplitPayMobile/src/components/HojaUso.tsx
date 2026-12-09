import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Hoja } from './Hoja';
import { IconTile, vibrar } from './IOS';
import { colors, type } from '../theme/ios';
import { PLANTILLAS, Uso } from '../utils/plantillas';
import { grupoService } from '../services/grupoService';
import { useAuth } from '../context/AuthContext';
import { avisar, mensajeDeError } from '../utils/alerta';

// NUEVO (mig4): "¿Para qué es el grupo?". Sale al crear un grupo (con "Omitir") y desde la
// información del grupo para cambiarlo. Guarda el uso y deja el grupo activo al día.
export function HojaUso({
  visible,
  grupo,
  onListo,
  textoOmitir = 'Omitir',
}: {
  visible: boolean;
  grupo: { grupoId: number; nombreGrupo: string; codigoInvitacion: string; rol: string; descripcion?: string | null; uso?: string | null } | null;
  onListo: () => void; // se llama al elegir, al omitir o al cerrar
  textoOmitir?: string;
}) {
  const { grupoActivo, cambiarGrupo } = useAuth();
  const [guardando, setGuardando] = useState<Uso | null>(null);

  const elegir = async (uso: Uso | null) => {
    if (!grupo) return;
    if (uso === (grupo.uso ?? null)) return onListo();
    try {
      setGuardando(uso ?? 'Amigos');
      await grupoService.definirUso(grupo.grupoId, uso);
      if (grupoActivo?.grupoId === grupo.grupoId) await cambiarGrupo({ ...grupoActivo, uso });
      if (uso) vibrar('exito');
      onListo();
    } catch (error) {
      avisar('No se pudo guardar', mensajeDeError(error, 'Intenta de nuevo.'));
    } finally {
      setGuardando(null);
    }
  };

  return (
    <Hoja visible={visible} titulo="¿Para qué es el grupo?" onCerrar={onListo}>
      <Text style={styles.ayuda}>Así te sugerimos lo que suele pagarse. Lo puedes cambiar después.</Text>
      <View style={styles.tarjeta}>
        {PLANTILLAS.map((p, i) => {
          const activo = grupo?.uso === p.uso;
          return (
            <View key={p.uso}>
              {i > 0 ? <View style={styles.separador} /> : null}
              <Pressable
                onPress={() => elegir(p.uso)}
                disabled={guardando !== null}
                accessibilityRole="button"
                accessibilityState={{ selected: activo }}
                accessibilityLabel={`${p.titulo}. ${p.sub}`}
                style={({ pressed }) => [styles.opcion, pressed && { backgroundColor: colors.pressed }]}
              >
                <IconTile icon={p.icono} tint="blue" size={36} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.titulo}>{p.titulo}</Text>
                  <Text style={styles.sub} numberOfLines={1}>{p.sub}</Text>
                </View>
                {guardando === p.uso ? (
                  <ActivityIndicator color={colors.blue} />
                ) : activo ? (
                  <Ionicons name="checkmark-circle" size={22} color={colors.blue} />
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>
      <Pressable
        onPress={() => (grupo?.uso ? elegir(null) : onListo())}
        disabled={guardando !== null}
        accessibilityRole="button"
        hitSlop={8}
        style={({ pressed }) => [styles.omitir, pressed && { opacity: 0.5 }]}
      >
        <Text style={styles.omitirTexto}>{grupo?.uso ? 'Quitar' : textoOmitir}</Text>
      </Pressable>
    </Hoja>
  );
}

const styles = StyleSheet.create({
  ayuda: { ...type.subhead, color: colors.secondaryLabel, marginBottom: 12 },
  tarjeta: { backgroundColor: colors.card, borderRadius: 14, overflow: 'hidden' },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12 },
  titulo: { ...type.body, color: colors.label, fontWeight: '600' },
  sub: { ...type.footnote, color: colors.secondaryLabel, marginTop: 1 },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginLeft: 60 },
  omitir: { alignSelf: 'center', paddingVertical: 14 },
  omitirTexto: { ...type.body, color: colors.secondaryLabel, fontWeight: '600' },
});
