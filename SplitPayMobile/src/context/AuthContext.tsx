import React, { createContext, useState, useContext } from 'react';
import * as SecureStore from 'expo-secure-store';
import { UserSession } from '../types/auth';
import { MiGrupo } from '../types/grupos';

// NUEVO (multigrupo): datos del grupo en el que el usuario está trabajando ahora mismo
export interface GrupoActivo {
  grupoId: number;
  nombreGrupo: string;
  codigoInvitacion: string;
  rol: string;
}

interface AuthContextType {
  user: UserSession | null;
  grupoActivo: GrupoActivo | null;
  esAdmin: boolean;
  signIn: (sessionData: UserSession) => Promise<void>;
  signOut: () => Promise<void>;
  cambiarGrupo: (grupo: MiGrupo | GrupoActivo) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [grupoActivo, setGrupoActivo] = useState<GrupoActivo | null>(null);

  const cambiarGrupo = async (grupo: MiGrupo | GrupoActivo) => {
    await SecureStore.setItemAsync('grupo_activo_id', String(grupo.grupoId));
    setGrupoActivo({
      grupoId: grupo.grupoId,
      nombreGrupo: grupo.nombreGrupo,
      codigoInvitacion: grupo.codigoInvitacion,
      rol: grupo.rol,
    });
  };

  const signIn = async (sessionData: UserSession) => {
    await SecureStore.setItemAsync('jwt_token', sessionData.token);
    // Al iniciar sesión se trabaja en el grupo principal (el del registro)
    await cambiarGrupo({
      grupoId: sessionData.grupoId,
      nombreGrupo: sessionData.nombreGrupo,
      codigoInvitacion: sessionData.codigoInvitacion,
      rol: sessionData.rol,
    });
    setUser(sessionData);
  };

  const signOut = async () => {
    await SecureStore.deleteItemAsync('jwt_token');
    await SecureStore.deleteItemAsync('grupo_activo_id');
    setGrupoActivo(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, grupoActivo, esAdmin: grupoActivo?.rol === 'Admin', signIn, signOut, cambiarGrupo }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
