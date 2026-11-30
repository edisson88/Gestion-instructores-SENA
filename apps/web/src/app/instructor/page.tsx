'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import EditNoteIcon from '@mui/icons-material/EditNote';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { AppShell } from '@/components/AppShell';
import {
  ConteoTexto,
  EstadoInformeChip,
  EstadoSoporteChip,
  formatFechaHora,
  RolAsignacionChip,
} from '@/components/StatusChips';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { isGestionRole, type InstructorFichaItem, type MisFichasResponse, type Periodo } from '@/lib/types';

function parseOptionalInt(raw: string): { ok: true; value: number | null } | { ok: false } {
  const t = raw.trim();
  if (t === '') return { ok: true, value: null };
  if (!/^\d+$/.test(t)) return { ok: false };
  return { ok: true, value: Number(t) };
}

export default function InstructorHomePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [periodoId, setPeriodoId] = useState<string>('');
  const [data, setData] = useState<MisFichasResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Diálogo de edición de estadísticas (línea base)
  const [editItem, setEditItem] = useState<InstructorFichaItem | null>(null);
  const [fMatriculados, setFMatriculados] = useState('');
  const [fEnFormacion, setFEnFormacion] = useState('');
  const [fParticipando, setFParticipando] = useState('');
  const [fRetirados, setFRetirados] = useState('');
  const [fCancelados, setFCancelados] = useState('');
  const [fEnProceso, setFEnProceso] = useState('');
  const [fFechaCorte, setFFechaCorte] = useState('');
  const [fObs, setFObs] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const abrirEditarEstadisticas = (item: InstructorFichaItem) => {
    const lb = item.lineaBase;
    setEditItem(item);
    setFMatriculados(lb?.matriculados !== null && lb?.matriculados !== undefined ? String(lb.matriculados) : '');
    setFEnFormacion(lb?.enFormacion !== null && lb?.enFormacion !== undefined ? String(lb.enFormacion) : '');
    setFParticipando(lb?.participando !== null && lb?.participando !== undefined ? String(lb.participando) : '');
    setFRetirados(lb?.retirados !== null && lb?.retirados !== undefined ? String(lb.retirados) : '');
    setFCancelados(lb?.cancelados !== null && lb?.cancelados !== undefined ? String(lb.cancelados) : '');
    setFEnProceso(lb?.enProcesoCancelacion !== null && lb?.enProcesoCancelacion !== undefined ? String(lb.enProcesoCancelacion) : '');
    setFFechaCorte(lb?.fechaCorte ?? '');
    setFObs(lb?.observacionRevision ?? '');
  };

  const guardarEstadisticas = async () => {
    if (!editItem || !data?.periodo) return;
    setError(null);
    const pMat = parseOptionalInt(fMatriculados);
    const pForm = parseOptionalInt(fEnFormacion);
    const pPart = parseOptionalInt(fParticipando);
    const pRet = parseOptionalInt(fRetirados);
    const pCanc = parseOptionalInt(fCancelados);
    const pProc = parseOptionalInt(fEnProceso);
    if (!pMat.ok || !pForm.ok || !pPart.ok || !pRet.ok || !pCanc.ok || !pProc.ok) {
      setError('Todas las estadísticas deben ser números enteros mayores o iguales a cero (o vacíos).');
      return;
    }

    setEditSaving(true);
    try {
      await api.actualizarLineaBaseInstructor(editItem.ficha.id, data.periodo.id, {
        matriculados: pMat.value,
        enFormacion: pForm.value,
        participando: pPart.value,
        retirados: pRet.value,
        cancelados: pCanc.value,
        enProcesoCancelacion: pProc.value,
        fechaCorte: fFechaCorte || null,
        observacionRevision: fObs.trim() || null,
      });
      setFeedback(`Estadísticas de la ficha ${editItem.ficha.numero} actualizadas correctamente.`);
      setEditItem(null);
      await cargar(periodoId || undefined);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible actualizar las estadísticas.');
    } finally {
      setEditSaving(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace('/login');
    else if (user.debeCambiarPassword) router.replace('/cambiar-password');
    else if (isGestionRole(user.rolSistema)) router.replace('/coordinacion');
  }, [user, authLoading, router]);

  const cargar = useCallback(async (selectedPeriodoId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const [listaPeriodos, misFichas] = await Promise.all([
        api.listarPeriodos(),
        api.misFichas(selectedPeriodoId || undefined),
      ]);
      setPeriodos(listaPeriodos);
      setData(misFichas);
      if (!selectedPeriodoId && misFichas.periodo) {
        setPeriodoId(misFichas.periodo.id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible cargar tus fichas asignadas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user && !isGestionRole(user.rolSistema) && !user.debeCambiarPassword) {
      void cargar(periodoId || undefined);
    }
  }, [authLoading, user, periodoId, cargar]);

  if (authLoading || !user || isGestionRole(user.rolSistema)) {
    return null;
  }

  return (
    <AppShell title="Panel de instructor">
      <Stack spacing={3}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}
        >
          <Box>
            <Typography variant="h5" color="secondary">
              Mis fichas asignadas
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Consulta tus asignaciones por periodo y diligencia el reporte manual de Juicios evaluativos en SOFIA Plus.
            </Typography>
          </Box>

          {periodos.length > 0 && (
            <TextField
              select
              size="small"
              label="Periodo de reporte"
              value={periodoId}
              onChange={(e) => setPeriodoId(e.target.value)}
              sx={{ minWidth: 240 }}
            >
              {periodos.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.codigo} — {p.nombre} ({p.estado === 'ABIERTO' ? 'Abierto' : 'Cerrado'})
                </MenuItem>
              ))}
            </TextField>
          )}
        </Stack>

        {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
        {feedback && <Alert severity="success" onClose={() => setFeedback(null)}>{feedback}</Alert>}

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        ) : !data?.periodo ? (
          <Alert severity="info">
            Aún no hay un periodo de reporte configurado. Contacta a Coordinación Académica.
          </Alert>
        ) : data.fichas.length === 0 ? (
          <Alert severity="info">
            No tienes fichas asignadas para el periodo <strong>{data.periodo.codigo}</strong>. Si consideras que falta una asignación, comunícate con Coordinación.
          </Alert>
        ) : (
          <Grid container spacing={2.5}>
            {data.fichas.map((item) => (
              <Grid key={item.ficha.id} size={{ xs: 12, md: 6 }}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <CardContent sx={{ flex: 1 }}>
                    <Stack spacing={1.5}>
                      <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <Box>
                          <Typography variant="h6" color="secondary">
                            Ficha {item.ficha.numero}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            {item.ficha.programaFormacion}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {[item.ficha.nivelFormacion, item.ficha.jornada, item.ficha.sede]
                              .filter(Boolean)
                              .join(' · ') || 'Sin detalles adicionales'}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {item.roles.map((r) => (
                            <RolAsignacionChip key={r} rol={r} />
                          ))}
                        </Stack>
                      </Stack>

                      <Divider />

                      {item.lineaBase && (
                        <Box
                          sx={{
                            p: 1.5,
                            borderRadius: 1.5,
                            bgcolor: 'grey.50',
                            border: '1px solid',
                            borderColor: 'divider',
                          }}
                        >
                          <Stack
                            direction="row"
                            spacing={1}
                            sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1, flexWrap: 'wrap' }}
                          >
                            <Typography variant="caption" color="secondary" sx={{ fontWeight: 700 }}>
                              Estadísticas iniciales de la ficha (línea base)
                            </Typography>
                            <Chip
                              size="small"
                              variant="outlined"
                              color={item.lineaBase.estadoRevision === 'REVISADO' ? 'success' : 'warning'}
                              label={
                                item.lineaBase.estadoRevision === 'REVISADO'
                                  ? 'Estadísticas actualizadas'
                                  : 'Datos iniciales pendientes de revisión'
                              }
                            />
                          </Stack>

                          <Grid container spacing={1}>
                            <Grid size={4}>
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                Matriculados
                              </Typography>
                              <ConteoTexto valor={item.lineaBase.matriculados} />
                            </Grid>
                            <Grid size={4}>
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                En formación
                              </Typography>
                              <ConteoTexto valor={item.lineaBase.enFormacion} />
                            </Grid>
                            <Grid size={4}>
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                Participando
                              </Typography>
                              <ConteoTexto valor={item.lineaBase.participando} />
                            </Grid>
                            <Grid size={4}>
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                Retirados
                              </Typography>
                              <ConteoTexto valor={item.lineaBase.retirados} />
                            </Grid>
                            <Grid size={4}>
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                Cancelados
                              </Typography>
                              <ConteoTexto valor={item.lineaBase.cancelados} />
                            </Grid>
                            <Grid size={4}>
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                En proc. canc.
                              </Typography>
                              <ConteoTexto valor={item.lineaBase.enProcesoCancelacion} />
                            </Grid>
                          </Grid>

                          {(item.lineaBase.inicioLectiva || item.lineaBase.finFicha) && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                              Lectiva: {item.lineaBase.inicioLectiva ?? '—'} → {item.lineaBase.finLectiva ?? '—'} · Fin ficha:{' '}
                              {item.lineaBase.finFicha ?? '—'}
                            </Typography>
                          )}
                        </Box>
                      )}

                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                        <Typography variant="caption" color="text.secondary">
                          Juicios SOFIA Plus:
                        </Typography>
                        <EstadoInformeChip estado={item.estadoJuicios} />
                        <EstadoSoporteChip estado={item.soporteVigente?.estado ?? null} />
                      </Stack>

                      <Grid container spacing={1}>
                        <Grid size={4}>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            Evaluados
                          </Typography>
                          <ConteoTexto valor={item.juicioResumen?.cantidadEvaluados} />
                        </Grid>
                        <Grid size={4}>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            Completos
                          </Typography>
                          <ConteoTexto valor={item.juicioResumen?.cantidadJuiciosCompletos} />
                        </Grid>
                        <Grid size={4}>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                            Pendientes
                          </Typography>
                          <ConteoTexto valor={item.juicioResumen?.cantidadJuiciosPendientes} />
                        </Grid>
                      </Grid>

                      <Typography variant="caption" color="text.secondary">
                        Última actualización: {formatFechaHora(item.ultimaActualizacion)}
                      </Typography>

                      {item.soporteVigente?.estado === 'DEVUELTO' && item.soporteVigente.observacionRevision && (
                        <Alert severity="warning" sx={{ py: 0.5 }}>
                          <strong>Soporte devuelto:</strong> {item.soporteVigente.observacionRevision}
                        </Alert>
                      )}
                    </Stack>
                  </CardContent>

                  <CardActions sx={{ px: 2, pb: 2, pt: 0, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                      <Button
                        component={Link}
                        href={`/instructor/fichas/${item.ficha.id}?periodoId=${data.periodo!.id}`}
                        variant="contained"
                        size="small"
                        startIcon={<EditNoteIcon />}
                      >
                        Juicios SOFIA Plus
                      </Button>
                      <Button
                        variant="outlined"
                        color="secondary"
                        size="small"
                        startIcon={<EditIcon />}
                        disabled={data.periodo!.estado !== 'ABIERTO'}
                        onClick={() => abrirEditarEstadisticas(item)}
                      >
                        Editar estadísticas
                      </Button>
                    </Stack>
                    {item.soporteVigente && (
                      <Button
                        component="a"
                        href={item.soporteVigente.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        size="small"
                        endIcon={<OpenInNewIcon />}
                      >
                        Abrir soporte
                      </Button>
                    )}
                  </CardActions>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}

        <Card sx={{ bgcolor: 'grey.50' }}>
          <CardContent>
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="subtitle2" color="secondary">
                  Módulos preparados para la siguiente etapa
                </Typography>
                <Chip size="small" label="En preparación (Etapa 2)" variant="outlined" />
              </Stack>
              <Typography variant="body2" color="text.secondary">
                El modelo de datos ya contempla los formularios de <strong>Registro del vocero</strong> (reportados para cancelación, condicionamientos sin levantar y análisis del vocero) y <strong>Registro transversal</strong> (aprendices pendientes de evidencia y análisis general por periodo). Se habilitarán progresivamente en la Etapa 2.
              </Typography>
            </Stack>
          </CardContent>
        </Card>
      </Stack>

      {/* Diálogo para editar estadísticas de la ficha */}
      <Dialog open={Boolean(editItem)} onClose={() => setEditItem(null)} fullWidth maxWidth="sm">
        <DialogTitle>
          Editar estadísticas — Ficha {editItem?.ficha.numero}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {editItem?.ficha.programaFormacion} · Todos los valores son enteros ≥ 0 (deja vacío si está sin diligenciar).
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  label="Matriculados"
                  type="number"
                  slotProps={{ htmlInput: { min: 0, step: 1 } }}
                  value={fMatriculados}
                  onChange={(e) => setFMatriculados(e.target.value)}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  label="En formación"
                  type="number"
                  slotProps={{ htmlInput: { min: 0, step: 1 } }}
                  value={fEnFormacion}
                  onChange={(e) => setFEnFormacion(e.target.value)}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  label="Participando"
                  type="number"
                  slotProps={{ htmlInput: { min: 0, step: 1 } }}
                  value={fParticipando}
                  onChange={(e) => setFParticipando(e.target.value)}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  label="Retirados"
                  type="number"
                  slotProps={{ htmlInput: { min: 0, step: 1 } }}
                  value={fRetirados}
                  onChange={(e) => setFRetirados(e.target.value)}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  label="Cancelados"
                  type="number"
                  slotProps={{ htmlInput: { min: 0, step: 1 } }}
                  value={fCancelados}
                  onChange={(e) => setFCancelados(e.target.value)}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  label="En proc. cancelación"
                  type="number"
                  slotProps={{ htmlInput: { min: 0, step: 1 } }}
                  value={fEnProceso}
                  onChange={(e) => setFEnProceso(e.target.value)}
                  fullWidth
                />
              </Grid>
            </Grid>
            <TextField
              label="Fecha de corte (opcional)"
              type="date"
              slotProps={{ inputLabel: { shrink: true } }}
              value={fFechaCorte}
              onChange={(e) => setFFechaCorte(e.target.value)}
              fullWidth
            />
            <TextField
              label="Observaciones (opcional)"
              value={fObs}
              onChange={(e) => setFObs(e.target.value)}
              multiline
              minRows={2}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditItem(null)}>Cancelar</Button>
          <Button variant="contained" onClick={guardarEstadisticas} disabled={editSaving}>
            {editSaving ? 'Guardando...' : 'Guardar estadísticas'}
          </Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  );
}
