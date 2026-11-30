'use client';

import React from 'react';
import { Chip, Typography } from '@mui/material';
import type { EstadoDiligenciamiento, EstadoSoporte, RolAsignacion } from '@/lib/types';

export function EstadoInformeChip({ estado }: { estado: EstadoDiligenciamiento }) {
  if (estado === 'ENVIADO') {
    return <Chip size="small" color="success" label="Enviado" />;
  }
  if (estado === 'BORRADOR') {
    return <Chip size="small" color="warning" label="En borrador" />;
  }
  return <Chip size="small" variant="outlined" label="Sin diligenciar" />;
}

export function EstadoSoporteChip({ estado }: { estado: EstadoSoporte | null }) {
  if (!estado) return <Chip size="small" variant="outlined" label="Sin vínculo" />;
  if (estado === 'VERIFICADO') return <Chip size="small" color="success" label="Verificado" />;
  if (estado === 'DEVUELTO') return <Chip size="small" color="error" label="Devuelto" />;
  return <Chip size="small" color="info" label="Pendiente de revisión" />;
}

const ROL_FICHA_LABEL: Record<RolAsignacion, string> = {
  VOCERO: 'Vocero',
  TRANSVERSAL: 'Transversal',
  COMPLEMENTARIO: 'Complementario',
  ETAPA_PRODUCTIVA: 'Etapa Productiva',
};

export function RolAsignacionChip({ rol }: { rol: RolAsignacion }) {
  return (
    <Chip
      size="small"
      color={rol === 'VOCERO' ? 'secondary' : rol === 'ETAPA_PRODUCTIVA' ? 'info' : 'default'}
      variant={rol === 'VOCERO' ? 'filled' : 'outlined'}
      label={ROL_FICHA_LABEL[rol] ?? rol}
    />
  );
}

/**
 * Distingue explícitamente "Sin diligenciar" (null/undefined) de 0 reportado.
 */
export function ConteoTexto({ valor }: { valor: number | null | undefined }) {
  if (valor === null || valor === undefined) {
    return (
      <Typography component="span" variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>
        Sin diligenciar
      </Typography>
    );
  }
  return (
    <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
      {valor}
    </Typography>
  );
}

export function formatFechaHora(iso: string | null | undefined): string {
  if (!iso) return 'Sin registro';
  try {
    return new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
