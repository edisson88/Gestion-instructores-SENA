'use client';

import React, { useEffect, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { api, ApiError } from '@/lib/api';
import type { Periodo, RegistrarFichaInstructorResponse, RolAsignacion } from '@/lib/types';

const NIVELES = [
  'Tecnólogo',
  'Técnico',
  'Técnico (Oferta cerrada)',
  'Especialización Tecnológica',
  'Auxiliar',
  'Operario',
];

const ROLES: { value: RolAsignacion; label: string }[] = [
  { value: 'VOCERO', label: 'Vocero' },
  { value: 'TRANSVERSAL', label: 'Transversal' },
  { value: 'COMPLEMENTARIO', label: 'Complementario' },
  { value: 'ETAPA_PRODUCTIVA', label: 'Etapa Productiva' },
];

function parseOptionalInt(raw: string): { ok: true; value: number | null } | { ok: false } {
  const t = raw.trim();
  if (t === '') return { ok: true, value: null };
  if (!/^\d+$/.test(t)) return { ok: false };
  return { ok: true, value: Number(t) };
}

interface Props {
  open: boolean;
  periodo: Pick<Periodo, 'id' | 'codigo' | 'nombre' | 'estado'> | null;
  onClose: () => void;
  onRegistrada: (resp: RegistrarFichaInstructorResponse) => void | Promise<void>;
}

const CONTADORES = [
  { key: 'matriculados', label: 'Matriculados' },
  { key: 'enFormacion', label: 'En formación' },
  { key: 'participando', label: 'Participando' },
  { key: 'retirados', label: 'Retirados' },
  { key: 'cancelados', label: 'Cancelados' },
  { key: 'enProcesoCancelacion', label: 'En proc. cancelación' },
] as const;

type ContadorKey = (typeof CONTADORES)[number]['key'];

const FECHAS = [
  { key: 'inicioLectiva', label: 'Inicio etapa lectiva' },
  { key: 'finLectiva', label: 'Fin etapa lectiva' },
  { key: 'finProductiva', label: 'Fin etapa productiva' },
  { key: 'finFicha', label: 'Fin de la ficha' },
  { key: 'fechaCorte', label: 'Fecha de corte de las cifras' },
] as const;

type FechaKey = (typeof FECHAS)[number]['key'];

const contadoresVacios = (): Record<ContadorKey, string> => ({
  matriculados: '',
  enFormacion: '',
  participando: '',
  retirados: '',
  cancelados: '',
  enProcesoCancelacion: '',
});

const fechasVacias = (): Record<FechaKey, string> => ({
  inicioLectiva: '',
  finLectiva: '',
  finProductiva: '',
  finFicha: '',
  fechaCorte: '',
});

export function RegistrarFichaDialog({ open, periodo, onClose, onRegistrada }: Props) {
  const [numero, setNumero] = useState('');
  const [programa, setPrograma] = useState('');
  const [nivel, setNivel] = useState('');
  const [jornada, setJornada] = useState('');
  const [sede, setSede] = useState('');
  const [rol, setRol] = useState<RolAsignacion | ''>('');
  const [contadores, setContadores] = useState(contadoresVacios);
  const [fechas, setFechas] = useState(fechasVacias);
  const [obs, setObs] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setNumero('');
      setPrograma('');
      setNivel('');
      setJornada('');
      setSede('');
      setRol('');
      setContadores(contadoresVacios());
      setFechas(fechasVacias());
      setObs('');
      setError(null);
    }
  }, [open]);

  const numeroValido = /^\d{4,12}$/.test(numero.trim());

  const guardar = async () => {
    if (!periodo) return;
    setError(null);
    if (!numeroValido) {
      setError('El número de ficha debe tener solo dígitos (entre 4 y 12).');
      return;
    }
    if (programa.trim().length < 3) {
      setError('Indica el programa de formación.');
      return;
    }
    if (!rol) {
      setError('Selecciona tu rol en la ficha.');
      return;
    }

    const parsed = {} as Record<ContadorKey, number | null>;
    for (const c of CONTADORES) {
      const p = parseOptionalInt(contadores[c.key]);
      if (!p.ok) {
        setError('Las estadísticas deben ser números enteros mayores o iguales a cero (o vacías).');
        return;
      }
      parsed[c.key] = p.value;
    }

    if (fechas.inicioLectiva && fechas.finLectiva && fechas.finLectiva < fechas.inicioLectiva) {
      setError('El fin de la etapa lectiva no puede ser anterior a su inicio.');
      return;
    }

    setSaving(true);
    try {
      const resp = await api.registrarFichaInstructor({
        periodoId: periodo.id,
        numero: numero.trim(),
        programaFormacion: programa.trim(),
        nivelFormacion: nivel || null,
        jornada: jornada.trim() || null,
        sede: sede.trim() || null,
        rol,
        lineaBase: {
          ...parsed,
          inicioLectiva: fechas.inicioLectiva || null,
          finLectiva: fechas.finLectiva || null,
          finProductiva: fechas.finProductiva || null,
          finFicha: fechas.finFicha || null,
          fechaCorte: fechas.fechaCorte || null,
          observacionRevision: obs.trim() || null,
        },
      });
      await onRegistrada(resp);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible registrar la ficha.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Registrar ficha asignada</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Alert severity="info" sx={{ py: 0.5 }}>
            Usa esta opción si Coordinación te asignó una ficha que no aparece en tu panel. Quedará vinculada a
            tu cuenta en el periodo <strong>{periodo?.codigo}</strong> y será visible para Coordinación. Si el
            número de ficha ya existe en el sistema, se conservan sus datos y solo se te vincula con el rol
            elegido.
          </Alert>

          {error && (
            <Alert severity="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 5 }}>
              <TextField
                label="Número de ficha"
                value={numero}
                onChange={(e) => setNumero(e.target.value.replace(/\D/g, ''))}
                required
                fullWidth
                autoFocus
                error={numero.length > 0 && !numeroValido}
                helperText={numero.length > 0 && !numeroValido ? 'Solo dígitos (4-12)' : 'Ej. 3235963'}
                slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 12 } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 7 }}>
              <TextField
                select
                label="Mi rol en la ficha"
                value={rol}
                onChange={(e) => setRol(e.target.value as RolAsignacion)}
                required
                fullWidth
                helperText="Solo puede haber un vocero activo por ficha"
              >
                {ROLES.map((r) => (
                  <MenuItem key={r.value} value={r.value}>
                    {r.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={12}>
              <TextField
                label="Programa de formación"
                value={programa}
                onChange={(e) => setPrograma(e.target.value)}
                required
                fullWidth
                slotProps={{ htmlInput: { maxLength: 200 } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                label="Nivel de formación"
                value={nivel}
                onChange={(e) => setNivel(e.target.value)}
                fullWidth
              >
                <MenuItem value="">
                  <em>Sin especificar</em>
                </MenuItem>
                {NIVELES.map((n) => (
                  <MenuItem key={n} value={n}>
                    {n}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Jornada (opcional)"
                value={jornada}
                onChange={(e) => setJornada(e.target.value)}
                fullWidth
                slotProps={{ htmlInput: { maxLength: 60 } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                label="Sede (opcional)"
                value={sede}
                onChange={(e) => setSede(e.target.value)}
                fullWidth
                slotProps={{ htmlInput: { maxLength: 120 } }}
              />
            </Grid>
          </Grid>

          <Accordion disableGutters variant="outlined">
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack>
                <Typography variant="subtitle2" color="secondary">
                  Estadísticas de la ficha (opcional)
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Puedes diligenciarlas ahora o después con «Editar estadísticas». Deja vacío lo que no sepas.
                </Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
              <Grid container spacing={2}>
                {CONTADORES.map((c) => (
                  <Grid key={c.key} size={{ xs: 6, sm: 4 }}>
                    <TextField
                      label={c.label}
                      type="number"
                      slotProps={{ htmlInput: { min: 0, step: 1 } }}
                      value={contadores[c.key]}
                      onChange={(e) => setContadores((prev) => ({ ...prev, [c.key]: e.target.value }))}
                      fullWidth
                      size="small"
                    />
                  </Grid>
                ))}
                {FECHAS.map((f) => (
                  <Grid key={f.key} size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label={f.label}
                      type="date"
                      slotProps={{ inputLabel: { shrink: true } }}
                      value={fechas[f.key]}
                      onChange={(e) => setFechas((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      fullWidth
                      size="small"
                    />
                  </Grid>
                ))}
                <Grid size={12}>
                  <TextField
                    label="Observaciones (opcional)"
                    value={obs}
                    onChange={(e) => setObs(e.target.value)}
                    multiline
                    minRows={2}
                    fullWidth
                    size="small"
                    slotProps={{ htmlInput: { maxLength: 1000 } }}
                  />
                </Grid>
              </Grid>
            </AccordionDetails>
          </Accordion>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        <Button variant="contained" onClick={guardar} disabled={saving || !periodo}>
          {saving ? 'Registrando...' : 'Registrar ficha'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
