import React from 'react';
import { colors } from '../theme/ios';
import { Chip } from './IOS';

interface Props {
  estado: string;
}

// CAMBIO (iOS v2): usa el Chip común con colores de sistema iOS
export const StatusBadge: React.FC<Props> = ({ estado }) => {
  switch (estado) {
    case 'Pagado':
      return <Chip text="Pagado" color={colors.green} />;
    case 'EnRevision':
      return <Chip text="En revisión" color={colors.orange} />;
    default:
      return <Chip text="Pendiente" color={colors.red} />;
  }
};
