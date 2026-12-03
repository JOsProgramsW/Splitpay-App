import { useState } from 'react';

// NUEVO (mig2): estado del "jalar para actualizar".
// Antes cada pantalla usaba su estado "cargando" para el RefreshControl. Como la pantalla también carga
// al volver a ella, el indicador se activaba solo y empujaba la vista hacia abajo (la pantalla "se arrastraba").
// Ahora el indicador solo se muestra cuando la persona jala la lista.
export function useRefresco(cargar: () => Promise<void>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await cargar();
    } finally {
      setRefreshing(false);
    }
  };
  return { refreshing, onRefresh };
}
