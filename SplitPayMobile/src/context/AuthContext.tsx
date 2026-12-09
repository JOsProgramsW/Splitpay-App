import React, { createContext, useState, useContext, useEffect } from 'react';
import { storage } from '../utils/storage';
import { UserSession } from '../types/auth';
import { MiGrupo } from '../types/grupos';

// NUEVO (multigrupo): datos del grupo en el que el usuario está trabajando ahora mismo
export interface GrupoActivo {
  grupoId: number;
  nombreGrupo: string;
  descripcion?: string | null;
  codigoInvitacion: string;
  rol: string;
  esPersonal?: boolean; // NUEVO (mig2): "Mis gastos" (sin grupo)
  uso?: string | null; // NUEVO (mig4): para qué es el grupo (plantilla)
}

interface AuthContextType {
  user: UserSession | null;
  grupoActivo: GrupoActivo | null;
  esAdmin: boolean;
  esPersonal: boolean; // NUEVO (mig2)
  signIn: (sessionData: UserSession) => Promise<void>;
  signOut: () => Promise<void>;
  cambiarGrupo: (grupo: MiGrupo | GrupoActivo) => Promise<void>;
  actualizarNombre: (nombre: string) => void; // NUEVO (v8): tras "¿Cómo te llamas?"
  listo: boolean; // NUEVO (mig2): ya se revisó si había una sesión guardada
}

// NUEVO (mig2): ¿ya venció el token? Se lee la fecha "exp" (segundos) que viene dentro del JWT.
// Si no se puede leer, se toma como vencido y se pide iniciar sesión otra vez.
const tokenVencido = (token: string) => {
  try {
    const datos = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return !datos.exp || datos.exp * 1000 < Date.now();
  } catch {
    return true;
  }
};

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [grupoActivo, setGrupoActivo] = useState<GrupoActivo | null>(null);
  const [listo, setListo] = useState(false);

  // NUEVO (mig2): al abrir la app (o recargar la página en la PC) se recupera la sesión guardada,
  // así ya no hay que iniciar sesión cada vez. Si el token venció, se borra y se muestra el inicio.
  useEffect(() => {
    (async () => {
      try {
        const sesion = await storage.get('sesion');
        const grupo = await storage.get('grupo_activo');
        if (sesion) {
          const datos: UserSession = JSON.parse(sesion);
          if (tokenVencido(datos.token)) {
            await signOut();
          } else {
            if (grupo) setGrupoActivo(JSON.parse(grupo));
            setUser(datos);
          }
        }
      } catch {
        // datos dañados: se empieza sin sesión
      } finally {
        setListo(true);
      }
    })();
  }, []);

  const cambiarGrupo = async (grupo: MiGrupo | GrupoActivo) => {
    const activo: GrupoActivo = {
      grupoId: grupo.grupoId,
      nombreGrupo: grupo.nombreGrupo,
      descripcion: grupo.descripcion ?? null,
      codigoInvitacion: grupo.codigoInvitacion,
      rol: grupo.rol,
      esPersonal: !!grupo.esPersonal,
      uso: grupo.uso ?? null, // NUEVO (mig4)
    };
    await storage.set('grupo_activo_id', String(grupo.grupoId));
    await storage.set('grupo_activo', JSON.stringify(activo)); // NUEVO (mig2): para recuperar la sesión
    setGrupoActivo(activo);
  };

  const signIn = async (sessionData: UserSession) => {
    await storage.set('jwt_token', sessionData.token);
    // Al iniciar sesión se trabaja en el grupo principal.
    // CAMBIO: una cuenta nueva puede no tener grupo todavía; Inicio le ofrece crear uno o unirse.
    if (sessionData.grupoId) {
      await cambiarGrupo({
        grupoId: sessionData.grupoId,
        nombreGrupo: sessionData.nombreGrupo,
        codigoInvitacion: sessionData.codigoInvitacion,
        rol: sessionData.rol,
        esPersonal: sessionData.esPersonal,
      });
    } else {
      await storage.remove('grupo_activo_id');
      await storage.remove('grupo_activo');
      setGrupoActivo(null);
    }
    await storage.set('sesion', JSON.stringify(sessionData)); // NUEVO (mig2)
    setUser(sessionData);
  };

  const actualizarNombre = (nombre: string) => {
    setUser((u) => {
      if (!u) return u;
      const nuevo = { ...u, nombreCompleto: nombre };
      storage.set('sesion', JSON.stringify(nuevo)); // NUEVO (mig2): que el nombre también se recuerde
      return nuevo;
    });
  };

  async function signOut() {
    await storage.remove('jwt_token');
    await storage.remove('grupo_activo_id');
    await storage.remove('grupo_activo'); // NUEVO (mig2)
    await storage.remove('sesion'); // NUEVO (mig2)
    setGrupoActivo(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, grupoActivo, esAdmin: grupoActivo?.rol === 'Admin', esPersonal: !!grupoActivo?.esPersonal, signIn, signOut, cambiarGrupo, actualizarNombre, listo }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
