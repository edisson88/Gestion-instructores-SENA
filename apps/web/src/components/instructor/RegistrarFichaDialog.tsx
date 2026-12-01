'use client';

import React, { useEffect, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { ConteoTexto } from '@/components/StatusChips';
import { api, ApiError } from '@/lib/api';
import type {
  FichaDisponibleInstructorItem,
  Periodo,
  RegistrarFichaInstructorResponse,
  RolAsignacion,
} from '@/lib/types';

const NIVELES = [
  'Tecnólogo',
  'Técnico',
  'Técnico (Oferta cerrada)',
  'Especialización Tecnológica',
  'Auxiliar',
  'Operario',
];

const ROLES: { value: RolAsignacion; label: string }[] = [
  { value: 'TRANSVERSAL', label: 'Transversal' },
  { value: 'ETAPA_PRODUCTIVA', label: 'Etapa Productiva' },
  { value: 'COMPLEMENTARIO', label: 'Complementario' },
  { value: 'VOCERO', label: 'Vocero' },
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
  const [modo, setModo] = useState<'EXISTENTE' | 'NUEVA'>('EXISTENTE');

  // Estado modo seleccionar ficha existente
  const [fichasDisponibles, setFichasDisponibles] = useState<FichaDisponibleInstructorItem[]>([]);
  const [cargandoFichas, setCargandoFichas] = useState(false);
  const [fichaSeleccionada, setFichaSeleccionada] = useState<FichaDisponibleInstructorItem | null>(null);
  const [rolExistente, setRolExistente] = useState<RolAsignacion | ''>('TRANSVERSAL');

  // Estado modo crear ficha nueva
  const [numero, setNumero] = useState('');
  const [programa, setPrograma] = useState('');
  const [nivel, setNivel] = useState('');
  const [jornada, setJornada] = useState('');
  const [sede, setSede] = useState('');
  const [rolNueva, setRolNueva] = useState<RolAsignacion | ''>('VOCERO');
  const [contadores, setContadores] = useState(contadoresVacios);
  const [fechas, setFechas] = useState(fechasVacias);
  const [obs, setObs] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setModo('EXISTENTE');
    setFichaSeleccionada(null);
    setRolExistente('TRANSVERSAL');
    setNumero('');
    setPrograma('');
    setNivel('');
    setJornada('');
    setSede('');
    setRolNueva('VOCERO');
    setContadores(contadoresVacios());
    setFechas(fechasVacias());
    setObs('');
    setError(null);

    let cancelado = false;
    setCargandoFichas(true);
    api
      .listarFichasDisponiblesInstructor()
      .then((lista) => {
        if (!cancelado) setFichasDisponibles(lista);
      })
      .catch((err) => {
        if (!cancelado) {
          setError(err instanceof ApiError ? err.message : 'No fue posible cargar el listado de fichas.');
        }
      })
      .finally(() => {
        if (!cancelado) setCargandoFichas(false);
      });
    return () => {
      cancelado = true;
    };
  }, [open]);

  const numeroValido = /^\d{4,12}$/.test(numero.trim());

  const guardarExistente = async () => {
    if (!periodo) return;
    setError(null);
    if (!fichaSeleccionada) {
      setError('Selecciona una ficha de la lista.');
      return;
    }
    if (!rolExistente) {
      setError('Selecciona tu rol en la ficha.');
      return;
    }

    setSaving(true);
    try {
      const resp = await api.vincularFichaInstructor({
        periodoId: periodo.id,
        fichaId: fichaSeleccionada.id,
        rol: rolExistente,
      });
      await onRegistrada(resp);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible vincular la ficha.');
    } finally {
      setSaving(false);
    }
  };

  const guardarNueva = async () => {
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
    if (!rolNueva) {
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
        rol: rolNueva,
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
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tabs
              value={modo}
              onChange={(_, v) => {
                setModo(v);
                setError(null);
              }}
            >
              <Tab value="EXISTENTE" label="Seleccionar ficha existente" />
              <Tab value="NUEVA" label="Crear ficha nueva" />
            </Tabs>
          </Box>

          {error && (
            <Alert severity="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          {modo === 'EXISTENTE' ? (
            <Stack spacing={2}>
              <Alert severity="info" sx={{ py: 0.5 }}>
                Selecciona de la lista la ficha que atendiste en el periodo <strong>{periodo?.codigo}</strong>.
                Se cargarán automáticamente el programa y las estadísticas registradas por el vocero.
              </Alert>

              <Autocomplete
                options={fichasDisponibles}
                loading={cargandoFichas}
                value={fichaSeleccionada}
                onChange={(_, value) => setFichaSeleccionada(value)}
                getOptionLabel={(opt) => `${opt.numero} — ${opt.programaFormacion}`}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                noOptionsText="No se encontraron fichas"
                loadingText="Cargando fichas..."
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Ficha / Programa de formación"
                    placeholder="Busca por número o nombre del programa..."
                    required
                  />
                )}
              />

              <TextField
                select
                label="Mi rol en la ficha"
                value={rolExistente}
                onChange={(e) => setRolExistente(e.target.value as RolAsignacion)}
                required
                fullWidth
                helperText="Si atiendes la ficha como Transversal, Etapa Productiva o Complementario, elige tu rol aquí."
              >
                {ROLES.map((r) => (
                  <MenuItem key={r.value} value={r.value}>
                    {r.label}
                  </MenuItem>
                ))}
              </TextField>

              {fichaSeleccionada && (
                <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.50' }}>
                  <Stack spacing={1.25}>
                    <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Box>
                        <Typography variant="subtitle1" color="secondary" sx={{ fontWeight: 700 }}>
                          Ficha {fichaSeleccionada.numero}
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>
                          {fichaSeleccionada.programaFormacion}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {[fichaSeleccionada.nivelFormacion, fichaSeleccionada.jornada, fichaSeleccionada.sede]
                            .filter(Boolean)
                            .join(' · ') || 'Sin detalles adicionales'}
                        </Typography>
                      </Box>
                      {fichaSeleccionada.lineaBase && (
                        <Chip
                          size="small"
                          variant="outlined"
                          color={fichaSeleccionada.lineaBase.estadoRevision === 'REVISADO' ? 'success' : 'warning'}
                          label={
                            fichaSeleccionada.lineaBase.estadoRevision === 'REVISADO'
                              ? 'Estadísticas actualizadas'
                              : 'Datos iniciales'
                          }
                        />
                      )}
                    </Stack>

                    {fichaSeleccionada.lineaBase ? (
                      <>
                        <Grid container spacing={1}>
                          <Grid size={4}>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                              Matriculados
                            </Typography>
                            <ConteoTexto valor={fichaSeleccionada.lineaBase.matriculados} />
                          </Grid>
                          <Grid size={4}>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                              En formación
                            </Typography>
                            <ConteoTexto valor={fichaSeleccionada.lineaBase.enFormacion} />
                          </Grid>
                          <Grid size={4}>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                              Participando
                            </Typography>
                            <ConteoTexto valor={fichaSeleccionada.lineaBase.participando} />
                          </Grid>
                          <Grid size={4}>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                              Retirados
                            </Typography>
                            <ConteoTexto valor={fichaSeleccionada.lineaBase.retirados} />
                          </Grid>
                          <Grid size={4}>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                              Cancelados
                            </Typography>
                            <ConteoTexto valor={fichaSeleccionada.lineaBase.cancelados} />
                          </Grid>
                          <Grid size={4}>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                              En proc. canc.
                            </Typography>
                            <ConteoTexto valor={fichaSeleccionada.lineaBase.enProcesoCancelacion} />
                          </Grid>
                        </Grid>
                        {(fichaSeleccionada.lineaBase.inicioLectiva || fichaSeleccionada.lineaBase.finFicha) && (
                          <Typography variant="caption" color="text.secondary">
                            Lectiva: {fichaSeleccionada.lineaBase.inicioLectiva ?? '—'} →{' '}
                            {fichaSeleccionada.lineaBase.finLectiva ?? '—'} · Fin ficha:{' '}
                            {fichaSeleccionada.lineaBase.finFicha ?? '—'}
                          </Typography>
                        )}
                      </>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        Esta ficha aún no tiene estadísticas diligenciadas.
                      </Typography>
                    )}
                  </Stack>
                </Paper>
              )}
            </Stack>
          ) : (
            <Stack spacing={2}>
              <Alert severity="info" sx={{ py: 0.5 }}>
                Usa esta pestaña solo si la ficha <strong>no aparece</strong> en la lista de fichas existentes.
                Quedará creada y vinculada a tu cuenta en el periodo <strong>{periodo?.codigo}</strong>.
              </Alert>

              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 5 }}>
                  <TextField
                    label="Número de ficha"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value.replace(/\D/g, ''))}
                    required
                    fullWidth
                    error={numero.length > 0 && !numeroValido}
                    helperText={numero.length > 0 && !numeroValido ? 'Solo dígitos (4-12)' : 'Ej. 3235963'}
                    slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 12 } }}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 7 }}>
                  <TextField
                    select
                    label="Mi rol en la ficha"
                    value={rolNueva}
                    onChange={(e) => setRolNueva(e.target.value as RolAsignacion)}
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
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        {modo === 'EXISTENTE' ? (
          <Button variant="contained" onClick={guardarExistente} disabled={saving || !periodo || !fichaSeleccionada}>
            {saving ? 'Vinculando...' : 'Vincular ficha'}
          </Button>
        ) : (
          <Button variant="contained" onClick={guardarNueva} disabled={saving || !periodo}>
            {saving ? 'Registrando...' : 'Registrar ficha'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
