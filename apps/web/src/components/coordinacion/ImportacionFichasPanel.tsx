'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import { api, ApiError } from '@/lib/api';
import type {
  ConfirmacionImportacionFichasResponse,
  Periodo,
  PrevisualizacionFichasResponse,
  UsuarioItem,
} from '@/lib/types';

interface Props {
  periodos: Periodo[];
  periodoId: string;
  usuarios: UsuarioItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

const ALERTA_LABEL: Record<string, string> = {
  ESTADISTICAS_INCOMPLETAS: 'Estadísticas incompletas',
  ESTADO_SUPERA_MATRICULADOS: 'Estado supera matriculados',
  ETAPA_PRACTICA_SIN_COINCIDENCIA_EXACTA: 'Etapa práctica sin coincidencia exacta',
  MATRICULADOS_DIFIERE_DE_SUMATORIA_ESTADOS: 'Matriculados ≠ sumatoria',
  PARTICIPANDO_DIFIERE_DE_FORMACION_MENOS_PROCESO: 'Participando ≠ formación - proceso',
  PROGRAMA_Y_NIVEL_PARECEN_INVERTIDOS: 'Programa y nivel invertidos',
  VOCERO_SIN_COINCIDENCIA_EXACTA: 'Vocero sin coincidencia exacta',
};

export function ImportacionFichasPanel({
  periodos,
  periodoId,
  usuarios,
  onRefresh,
  onFeedback,
  onError,
}: Props) {
  const [preview, setPreview] = useState<PrevisualizacionFichasResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState<string>('TODAS');
  const [crearAsignaciones, setCrearAsignaciones] = useState(false);
  const [selectedPeriodoId, setSelectedPeriodoId] = useState(periodoId);
  const [confirming, setConfirming] = useState(false);
  const [ultimoResultado, setUltimoResultado] = useState<ConfirmacionImportacionFichasResponse | null>(null);

  // Correcciones explícitas de programa/nivel invertidos (confirmadas por coordinación)
  const [correcciones, setCorrecciones] = useState<
    Record<string, { programaFormacion: string; nivelFormacion: string }>
  >({});

  // Selecciones manuales para propuestas sin coincidencia exacta
  const [manualVocero, setManualVocero] = useState<Record<string, string>>({});
  const [manualEp, setManualEp] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!selectedPeriodoId && periodoId) setSelectedPeriodoId(periodoId);
  }, [periodoId, selectedPeriodoId]);

  const instructoresActivos = useMemo(
    () => usuarios.filter((u) => u.rolSistema.codigo === 'INSTRUCTOR' && u.estado === 'ACTIVO'),
    [usuarios],
  );

  const cargarPreview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.previsualizarImportacionFichas();
      setPreview(data);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'No fue posible previsualizar el archivo de fichas base.');
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    void cargarPreview();
  }, [cargarPreview]);

  const fichasFiltradas = useMemo(() => {
    if (!preview) return [];
    return preview.fichas.filter((f) => {
      if (filtro === 'NUEVAS') return f.estadoExistencia === 'NUEVA';
      if (filtro === 'EXISTENTES') return f.estadoExistencia === 'EXISTENTE';
      if (filtro === 'INCOMPLETAS') return f.esIncompleta;
      if (filtro === 'INCONSISTENTES') return f.esInconsistente;
      if (filtro === 'INVERTIDAS') return f.programaYNivelInvertidos;
      if (filtro === 'PENDIENTES_ASIG') return !f.voceroResuelto || !f.etapaPracticaResuelto;
      return true;
    });
  }, [preview, filtro]);

  const intercambiarProgramaNivel = (numero: string, programaActual: string, nivelActual: string | null) => {
    setCorrecciones((prev) => {
      if (prev[numero]) {
        const next = { ...prev };
        delete next[numero];
        return next;
      }
      return {
        ...prev,
        [numero]: {
          programaFormacion: nivelActual ?? programaActual,
          nivelFormacion: programaActual,
        },
      };
    });
  };

  const confirmarImportacion = async () => {
    if (crearAsignaciones && !selectedPeriodoId) {
      onError('Debe seleccionar un periodo de reporte antes de crear asignaciones.');
      return;
    }
    setConfirming(true);
    try {
      const correccionesProgramaNivel = Object.entries(correcciones).map(([numero, c]) => ({
        numero,
        programaFormacion: c.programaFormacion,
        nivelFormacion: c.nivelFormacion,
      }));
      const asignacionesManuales = [
        ...Object.entries(manualVocero)
          .filter(([, uid]) => Boolean(uid))
          .map(([numero, usuarioId]) => ({ numero, rol: 'VOCERO' as const, usuarioId })),
        ...Object.entries(manualEp)
          .filter(([, uid]) => Boolean(uid))
          .map(([numero, usuarioId]) => ({ numero, rol: 'ETAPA_PRODUCTIVA' as const, usuarioId })),
      ];

      const res = await api.confirmarImportacionFichas({
        periodoId: crearAsignaciones ? selectedPeriodoId : undefined,
        crearAsignaciones,
        correccionesProgramaNivel,
        asignacionesManuales,
      });
      setUltimoResultado(res);
      onFeedback(
        `Importación confirmada: ${res.fichasCreadas} fichas creadas, ${res.fichasExistentes} ya existentes, ${res.lineasBaseCreadas} líneas base nuevas.`,
      );
      await Promise.all([cargarPreview(), onRefresh()]);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'No fue posible confirmar la importación.');
    } finally {
      setConfirming(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!preview) {
    return <Alert severity="error">No se pudo cargar data/fichas_base_para_importar.json.</Alert>;
  }

  const r = preview.resumen;

  return (
    <Stack spacing={2.5}>
      <Alert severity="warning">
        <strong>Datos iniciales pendientes de revisión</strong> — Fuente: <code>{preview.fuente}</code> · Fecha de corte:{' '}
        <em>Desconocida (nula)</em>. {preview.nota} Estas cifras se guardan en una entidad de <strong>línea base</strong> separada y nunca sobrescriben informes de instructores ni contraseñas.
      </Alert>

      {/* Tarjetas resumen de previsualización */}
      <Grid container spacing={2}>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card>
            <CardContent sx={{ py: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Total JSON</Typography>
              <Typography variant="h5" color="secondary">{r.totalFichas}</Typography>
              <Typography variant="caption" color="text.secondary">Excluidas: {r.filasExcluidas.length}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card>
            <CardContent sx={{ py: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Nuevas</Typography>
              <Typography variant="h5" color="primary">{r.nuevas}</Typography>
              <Typography variant="caption" color="text.secondary">Existentes: {r.existentes}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card>
            <CardContent sx={{ py: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Incompletas</Typography>
              <Typography variant="h5" color="warning.main">{r.incompletas}</Typography>
              <Typography variant="caption" color="text.secondary">Con cifras nulas</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card>
            <CardContent sx={{ py: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Inconsistentes</Typography>
              <Typography variant="h5" color="error.main">{r.inconsistentes}</Typography>
              <Typography variant="caption" color="text.secondary">Invertidas: {r.programaYNivelInvertidos}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card>
            <CardContent sx={{ py: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Vocero exacto</Typography>
              <Typography variant="h5" color="secondary">{r.vocerosExactosEncontrados}</Typography>
              <Typography variant="caption" color="text.secondary">Pend.: {r.vocerosPendientesSeleccion}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card>
            <CardContent sx={{ py: 1.5 }}>
              <Typography variant="caption" color="text.secondary">Etapa prod. exacta</Typography>
              <Typography variant="h5" color="secondary">{r.etapaPracticaExactosEncontrados}</Typography>
              <Typography variant="caption" color="text.secondary">Pend.: {r.etapaPracticaPendientesSeleccion}</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Conteo de alertas incluidas en el JSON */}
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
        {Object.entries(r.conteoAlertas).map(([k, count]) => (
          <Chip
            key={k}
            size="small"
            variant="outlined"
            color={k === 'PROGRAMA_Y_NIVEL_PARECEN_INVERTIDOS' || k === 'ESTADO_SUPERA_MATRICULADOS' ? 'error' : 'warning'}
            label={`${ALERTA_LABEL[k] ?? k}: ${count}`}
          />
        ))}
      </Stack>

      {ultimoResultado && (
        <Alert severity="success">
          <strong>Resultado de confirmación (idempotente):</strong> Fichas creadas: {ultimoResultado.fichasCreadas} · Ya existentes:{' '}
          {ultimoResultado.fichasExistentes} · Líneas base creadas: {ultimoResultado.lineasBaseCreadas} (existentes:{' '}
          {ultimoResultado.lineasBaseExistentes}) · Asignaciones VOCERO creadas: {ultimoResultado.asignacionesVoceroCreadas} (pendientes:{' '}
          {ultimoResultado.asignacionesVoceroPendientes}) · Asignaciones ETAPA_PRODUCTIVA creadas:{' '}
          {ultimoResultado.asignacionesEtapaProdCreadas} (pendientes: {ultimoResultado.asignacionesEtapaProdPendientes}).
        </Alert>
      )}

      {/* Barra de confirmación + filtros */}
      <Card>
        <CardContent>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', md: 'center' } }}
          >
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={crearAsignaciones}
                    onChange={(e) => setCrearAsignaciones(e.target.checked)}
                  />
                }
                label="Crear asignaciones propuestas (VOCERO y ETAPA_PRODUCTIVA)"
              />
              {crearAsignaciones && (
                <TextField
                  select
                  size="small"
                  label="Periodo obligatorio"
                  value={selectedPeriodoId}
                  onChange={(e) => setSelectedPeriodoId(e.target.value)}
                  sx={{ minWidth: 220 }}
                  error={!selectedPeriodoId}
                >
                  {periodos.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.codigo} — {p.nombre}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            </Stack>

            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <TextField
                select
                size="small"
                label="Filtrar"
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
                sx={{ minWidth: 190 }}
              >
                <MenuItem value="TODAS">Todas ({r.totalFichas})</MenuItem>
                <MenuItem value="NUEVAS">Nuevas ({r.nuevas})</MenuItem>
                <MenuItem value="EXISTENTES">Ya existentes ({r.existentes})</MenuItem>
                <MenuItem value="INCOMPLETAS">Incompletas ({r.incompletas})</MenuItem>
                <MenuItem value="INCONSISTENTES">Inconsistentes ({r.inconsistentes})</MenuItem>
                <MenuItem value="INVERTIDAS">Programa/Nivel invertidos ({r.programaYNivelInvertidos})</MenuItem>
                <MenuItem value="PENDIENTES_ASIG">Sin coincidencia exacta</MenuItem>
              </TextField>

              <Button
                variant="contained"
                startIcon={<CloudUploadIcon />}
                disabled={confirming || (crearAsignaciones && !selectedPeriodoId)}
                onClick={confirmarImportacion}
              >
                {confirming ? 'Importando...' : 'Confirmar importación'}
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* Tabla de previsualización de las 54 fichas */}
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: 'grey.100' }}>
              <TableCell><strong>Fila / Ficha</strong></TableCell>
              <TableCell><strong>Programa / Nivel (normalizado)</strong></TableCell>
              <TableCell><strong>Propuesta VOCERO</strong></TableCell>
              <TableCell><strong>Propuesta ETAPA_PRODUCTIVA</strong></TableCell>
              <TableCell><strong>Cifras iniciales (sin fecha corte)</strong></TableCell>
              <TableCell><strong>Alertas</strong></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {fichasFiltradas.map((f) => {
              const corr = correcciones[f.numero];
              return (
                <TableRow key={f.numero} hover>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {f.numero}
                    </Typography>
                    <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                      <Chip size="small" variant="outlined" label={`Fila ${f.filaExcel}`} />
                      <Chip
                        size="small"
                        color={f.estadoExistencia === 'NUEVA' ? 'primary' : 'default'}
                        label={f.estadoExistencia === 'NUEVA' ? 'Nueva' : 'Existente'}
                      />
                    </Stack>
                  </TableCell>

                  <TableCell sx={{ maxWidth: 280 }}>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {corr
                        ? corr.programaFormacion
                        : (f.fichaActual?.programaFormacion ?? f.programaEnFuente)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      Nivel:{' '}
                      {corr
                        ? corr.nivelFormacion
                        : (f.fichaActual?.nivelFormacion ?? f.nivelEnFuente ?? '—')}
                    </Typography>
                    {f.programaYNivelInvertidos && (
                      <Button
                        size="small"
                        variant={corr ? 'contained' : 'outlined'}
                        color={corr ? 'success' : 'error'}
                        startIcon={<SwapHorizIcon />}
                        sx={{ mt: 0.5 }}
                        onClick={() =>
                          intercambiarProgramaNivel(
                            f.numero,
                            f.fichaActual?.programaFormacion ?? f.programaEnFuente,
                            f.fichaActual?.nivelFormacion ?? f.nivelEnFuente,
                          )
                        }
                      >
                        {corr ? 'Corrección lista (deshacer)' : 'Intercambiar programa/nivel'}
                      </Button>
                    )}
                  </TableCell>

                  <TableCell sx={{ minWidth: 200 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      Fuente: {f.voceroPropuesto.nombreEnFuente ?? '—'}
                    </Typography>
                    {f.voceroResuelto ? (
                      <Chip size="small" color="success" variant="outlined" label={`Exacto: ${f.voceroResuelto.email}`} />
                    ) : (
                      <TextField
                        select
                        size="small"
                        placeholder="Seleccionar manual"
                        value={manualVocero[f.numero] ?? ''}
                        onChange={(e) => setManualVocero((p) => ({ ...p, [f.numero]: e.target.value }))}
                        sx={{ mt: 0.5, minWidth: 190 }}
                      >
                        <MenuItem value="">
                          <em>Pendiente (selección manual)</em>
                        </MenuItem>
                        {instructoresActivos.map((u) => (
                          <MenuItem key={u.id} value={u.id}>
                            {u.nombreCompleto}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                  </TableCell>

                  <TableCell sx={{ minWidth: 200 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      Fuente: {f.etapaPracticaPropuesto.nombreEnFuente ?? '—'}
                    </Typography>
                    {f.etapaPracticaResuelto ? (
                      <Chip size="small" color="success" variant="outlined" label={`Exacto: ${f.etapaPracticaResuelto.email}`} />
                    ) : (
                      <TextField
                        select
                        size="small"
                        value={manualEp[f.numero] ?? ''}
                        onChange={(e) => setManualEp((p) => ({ ...p, [f.numero]: e.target.value }))}
                        sx={{ mt: 0.5, minWidth: 190 }}
                      >
                        <MenuItem value="">
                          <em>Pendiente (selección manual)</em>
                        </MenuItem>
                        {instructoresActivos.map((u) => (
                          <MenuItem key={u.id} value={u.id}>
                            {u.nombreCompleto}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                  </TableCell>

                  <TableCell>
                    <Typography variant="caption" sx={{ display: 'block' }}>
                      Mat: <strong>{f.estadisticasIniciales.matriculados ?? '—'}</strong> · Form:{' '}
                      <strong>{f.estadisticasIniciales.enFormacion ?? '—'}</strong>
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Ret: {f.estadisticasIniciales.retirados ?? '—'} · Canc: {f.estadisticasIniciales.cancelados ?? '—'} · Part:{' '}
                      {f.estadisticasIniciales.participando ?? '—'}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    {f.alertas.length === 0 ? (
                      <Chip size="small" color="success" variant="outlined" label="Sin alertas" />
                    ) : (
                      <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
                        {f.alertas.map((a) => (
                          <Chip
                            key={a}
                            size="small"
                            color={
                              a === 'PROGRAMA_Y_NIVEL_PARECEN_INVERTIDOS' || a === 'ESTADO_SUPERA_MATRICULADOS'
                                ? 'error'
                                : 'warning'
                            }
                            variant="outlined"
                            label={ALERTA_LABEL[a] ?? a}
                          />
                        ))}
                      </Stack>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
}
