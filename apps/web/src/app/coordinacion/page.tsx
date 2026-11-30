'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import RefreshIcon from '@mui/icons-material/Refresh';
import { AppShell } from '@/components/AppShell';
import { FichasPeriodosPanel } from '@/components/coordinacion/FichasPeriodosPanel';
import { ImportacionFichasPanel } from '@/components/coordinacion/ImportacionFichasPanel';
import { InstructoresPanel } from '@/components/coordinacion/InstructoresPanel';
import {
  ConteoTexto,
  EstadoInformeChip,
  EstadoSoporteChip,
  formatFechaHora,
} from '@/components/StatusChips';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  isGestionRole,
  type AsignacionItem,
  type CoordinacionDashboardResponse,
  type CoordinacionFichaRow,
  type FichaAdminItem,
  type Periodo,
  type RolCatalogoItem,
  type SolicitudRegistroItem,
  type UsuarioItem,
} from '@/lib/types';

export default function CoordinacionDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [tab, setTab] = useState(0);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [periodoId, setPeriodoId] = useState('');
  const [dashboard, setDashboard] = useState<CoordinacionDashboardResponse | null>(null);
  const [solicitudes, setSolicitudes] = useState<SolicitudRegistroItem[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioItem[]>([]);
  const [fichasAdmin, setFichasAdmin] = useState<FichaAdminItem[]>([]);
  const [asignaciones, setAsignaciones] = useState<AsignacionItem[]>([]);
  const [rolesFicha, setRolesFicha] = useState<RolCatalogoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Diálogo de revisión de soporte
  const [reviewRow, setReviewRow] = useState<CoordinacionFichaRow | null>(null);
  const [reviewEstado, setReviewEstado] = useState<'VERIFICADO' | 'DEVUELTO'>('VERIFICADO');
  const [reviewObs, setReviewObs] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);

  // Diálogo de aprobación/rechazo de solicitud
  const [solDialog, setSolDialog] = useState<{ item: SolicitudRegistroItem; accion: 'APROBAR' | 'RECHAZAR' } | null>(
    null,
  );
  const [solPassword, setSolPassword] = useState('');
  const [solObs, setSolObs] = useState('');
  const [solSaving, setSolSaving] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace('/login');
    else if (user.debeCambiarPassword) router.replace('/cambiar-password');
    else if (!isGestionRole(user.rolSistema)) router.replace('/instructor');
  }, [user, authLoading, router]);

  const cargar = useCallback(async (selectedPeriodoId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const [listaPeriodos, dash, sols, listaUsuarios, listaFichas, listaAsigs, listaRolesFicha] =
        await Promise.all([
          api.listarPeriodos(),
          api.dashboardCoordinacion(selectedPeriodoId || undefined),
          api.listarSolicitudes(),
          api.listarUsuarios(),
          api.listarFichas(),
          api.listarAsignaciones(),
          api.listarRoles('FICHA'),
        ]);
      setPeriodos(listaPeriodos);
      setDashboard(dash);
      setSolicitudes(sols);
      setUsuarios(listaUsuarios);
      setFichasAdmin(listaFichas);
      setAsignaciones(listaAsigs);
      setRolesFicha(listaRolesFicha);
      if (!selectedPeriodoId && dash.periodo) {
        setPeriodoId(dash.periodo.id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible cargar el panel de coordinación.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && isGestionRole(user?.rolSistema) && !user?.debeCambiarPassword) {
      void cargar(periodoId || undefined);
    }
  }, [authLoading, user, periodoId, cargar]);

  const abrirRevision = (row: CoordinacionFichaRow) => {
    setReviewRow(row);
    setReviewEstado(row.soporteVigente?.estado === 'DEVUELTO' ? 'DEVUELTO' : 'VERIFICADO');
    setReviewObs(row.soporteVigente?.observacionRevision ?? '');
  };

  const guardarRevision = async () => {
    if (!reviewRow?.soporteVigente) return;
    setError(null);
    setReviewSaving(true);
    try {
      await api.revisarSoporte(reviewRow.soporteVigente.id, reviewEstado, reviewObs.trim() || undefined);
      setFeedback(`Soporte de la ficha ${reviewRow.ficha.numero} marcado como ${reviewEstado}.`);
      setReviewRow(null);
      await cargar(periodoId || undefined);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible guardar la revisión.');
    } finally {
      setReviewSaving(false);
    }
  };

  const ejecutarAccionSolicitud = async () => {
    if (!solDialog) return;
    setError(null);
    setSolSaving(true);
    try {
      if (solDialog.accion === 'APROBAR') {
        await api.aprobarSolicitud(solDialog.item.id, solPassword, solObs.trim() || undefined);
        setFeedback(`Solicitud de ${solDialog.item.nombreCompleto} aprobada. Recuerda asignarle sus fichas.`);
      } else {
        await api.rechazarSolicitud(solDialog.item.id, solObs.trim());
        setFeedback(`Solicitud de ${solDialog.item.nombreCompleto} rechazada.`);
      }
      setSolDialog(null);
      setSolPassword('');
      setSolObs('');
      await cargar(periodoId || undefined);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible procesar la solicitud.');
    } finally {
      setSolSaving(false);
    }
  };

  if (authLoading || !user || !isGestionRole(user.rolSistema)) return null;

  const m = dashboard?.metricas;

  return (
    <AppShell title="Dashboard de Coordinación">
      <Stack spacing={3}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}
        >
          <Box>
            <Typography variant="h5" color="secondary">
              Seguimiento de informes finales
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Avance de diligenciamiento de Juicios evaluativos en SOFIA Plus y revisión de soportes en OneDrive.
            </Typography>
          </Box>

          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            {periodos.length > 0 && (
              <TextField
                select
                size="small"
                label="Periodo"
                value={periodoId}
                onChange={(e) => setPeriodoId(e.target.value)}
                sx={{ minWidth: 220 }}
              >
                {periodos.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.codigo} — {p.nombre}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshIcon />}
              onClick={() => cargar(periodoId || undefined)}
            >
              Actualizar
            </Button>
          </Stack>
        </Stack>

        {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
        {feedback && <Alert severity="success" onClose={() => setFeedback(null)}>{feedback}</Alert>}

        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
          <Tab label="Avance de fichas" />
          <Tab label={`Instructores y asignaciones (${usuarios.filter((u) => u.rolSistema.codigo === 'INSTRUCTOR').length})`} />
          <Tab label={`Fichas y periodos (${fichasAdmin.length})`} />
          <Tab label="Importación línea base" />
          <Tab
            label={
              <Badge color="warning" badgeContent={dashboard?.solicitudesPendientes ?? 0} sx={{ pr: 1.5 }}>
                Solicitudes de registro
              </Badge>
            }
          />
        </Tabs>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        ) : tab === 0 ? (
          !dashboard?.periodo || !m ? (
            <Alert severity="info">
              No hay periodos de reporte creados aún. Crea un periodo desde la API o ejecuta el seed de demostración.
            </Alert>
          ) : (
            <Stack spacing={3}>
              {/* Métricas agregadas reales (nunca confunden sin diligenciar con 0) */}
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Card>
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">
                        Avance de fichas
                      </Typography>
                      <Typography variant="h5" color="secondary">
                        {m.fichasDiligenciadas} / {m.totalFichas}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Enviadas: {m.fichasEnviadas} · Borrador: {m.fichasBorrador} · Sin diligenciar: {m.fichasSinDiligenciar}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Card>
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">
                        Aprendices evaluados (suma)
                      </Typography>
                      <Typography variant="h5" color="secondary">
                        {m.totalEvaluados === null ? 'Sin diligenciar' : m.totalEvaluados}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Reportado en {m.fichasConEvaluados} de {m.totalFichas} fichas
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Card>
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">
                        Juicios completos / pendientes
                      </Typography>
                      <Typography variant="h6" color="secondary">
                        {m.totalJuiciosCompletos === null ? 'Sin datos' : m.totalJuiciosCompletos} /{' '}
                        {m.totalJuiciosPendientes === null ? 'Sin datos' : m.totalJuiciosPendientes}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Completos ({m.fichasConCompletos} fichas) · Pendientes ({m.fichasConPendientes} fichas)
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <Card>
                    <CardContent>
                      <Typography variant="caption" color="text.secondary">
                        Soportes OneDrive
                      </Typography>
                      <Typography variant="h5" color="secondary">
                        {m.soportesVerificados} verif.
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Pend.: {m.soportesPendientes} · Dev.: {m.soportesDevueltos} · Sin vínculo: {m.soportesSinRegistrar}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>

              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'grey.100' }}>
                      <TableCell><strong>Ficha / Programa</strong></TableCell>
                      <TableCell><strong>Instructor responsable</strong></TableCell>
                      <TableCell><strong>Línea base (heredada)</strong></TableCell>
                      <TableCell><strong>Reportado (SOFIA Plus)</strong></TableCell>
                      <TableCell align="right"><strong>Evaluados</strong></TableCell>
                      <TableCell align="right"><strong>Completos</strong></TableCell>
                      <TableCell align="right"><strong>Pendientes</strong></TableCell>
                      <TableCell><strong>Última actualización</strong></TableCell>
                      <TableCell><strong>Soporte OneDrive</strong></TableCell>
                      <TableCell align="right"><strong>Acciones</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {dashboard.fichas.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={10} align="center" sx={{ py: 4 }}>
                          <Typography variant="body2" color="text.secondary">
                            No hay fichas activas registradas.
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      dashboard.fichas.map((row) => (
                        <TableRow key={row.ficha.id} hover>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                              {row.ficha.numero}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                              {row.ficha.programaFormacion}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            {row.vocero ? (
                              <Typography variant="body2">
                                {row.vocero.nombreCompleto}{' '}
                                <Typography component="span" variant="caption" color="text.secondary">
                                  (Vocero)
                                </Typography>
                              </Typography>
                            ) : (
                              <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                                Sin vocero asignado
                              </Typography>
                            )}
                            {row.transversales.length > 0 && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                Transv.: {row.transversales.map((t) => t.nombreCompleto).join(', ')}
                              </Typography>
                            )}
                            {row.complementarios && row.complementarios.length > 0 && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                Compl.: {row.complementarios.map((t) => t.nombreCompleto).join(', ')}
                              </Typography>
                            )}
                            {row.etapaProductiva && row.etapaProductiva.length > 0 && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                E. Prod.: {row.etapaProductiva.map((t) => t.nombreCompleto).join(', ')}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>
                            {row.lineaBase ? (
                              <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
                                <Chip
                                  size="small"
                                  color={row.lineaBase.estadoRevision === 'REVISADO' ? 'success' : 'warning'}
                                  variant="outlined"
                                  label={
                                    row.lineaBase.estadoRevision === 'REVISADO'
                                      ? 'Línea base revisada'
                                      : 'Datos iniciales pendientes de revisión'
                                  }
                                />
                                <Typography variant="caption" color="text.secondary">
                                  Mat: {row.lineaBase.matriculados ?? '—'} · Form: {row.lineaBase.enFormacion ?? '—'} · Part:{' '}
                                  {row.lineaBase.participando ?? '—'}
                                </Typography>
                              </Stack>
                            ) : (
                              <Typography variant="caption" color="text.secondary">
                                Sin línea base
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>
                            <EstadoInformeChip estado={row.estadoDiligenciamiento} />
                          </TableCell>
                          <TableCell align="right">
                            <ConteoTexto valor={row.juicio?.cantidadEvaluados} />
                          </TableCell>
                          <TableCell align="right">
                            <ConteoTexto valor={row.juicio?.cantidadJuiciosCompletos} />
                          </TableCell>
                          <TableCell align="right">
                            <ConteoTexto valor={row.juicio?.cantidadJuiciosPendientes} />
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption" sx={{ display: 'block' }}>
                              {formatFechaHora(row.ultimaActualizacion)}
                            </Typography>
                            {row.actualizadoPor && (
                              <Typography variant="caption" color="text.secondary">
                                {row.actualizadoPor.nombreCompleto}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>
                            <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
                              <EstadoSoporteChip estado={row.soporteVigente?.estado ?? null} />
                              {row.soporteVigente?.observacionRevision && (
                                <Typography variant="caption" color="text.secondary" sx={{ maxWidth: 180 }}>
                                  {row.soporteVigente.observacionRevision}
                                </Typography>
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell align="right">
                            {row.soporteVigente ? (
                              <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
                                <Button
                                  component="a"
                                  href={row.soporteVigente.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  size="small"
                                  variant="outlined"
                                  endIcon={<OpenInNewIcon />}
                                >
                                  Abrir
                                </Button>
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="secondary"
                                  startIcon={<FactCheckIcon />}
                                  onClick={() => abrirRevision(row)}
                                >
                                  Revisar
                                </Button>
                              </Stack>
                            ) : (
                              <Typography variant="caption" color="text.secondary">
                                —
                              </Typography>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              <Card sx={{ bgcolor: 'grey.50' }}>
                <CardContent>
                  <Stack spacing={0.75}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <Typography variant="subtitle2" color="secondary">
                        Próximos módulos de Etapa 2
                      </Typography>
                      <Chip size="small" label="En construcción" variant="outlined" />
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      Formularios detallados del vocero (cancelaciones, condicionamientos y análisis) e informes transversales/complementarios/etapa productiva.
                    </Typography>
                  </Stack>
                </CardContent>
              </Card>
            </Stack>
          )
        ) : tab === 1 ? (
          <InstructoresPanel
            currentUser={user}
            usuarios={usuarios}
            periodos={periodos}
            periodoId={periodoId}
            fichas={fichasAdmin}
            asignaciones={asignaciones}
            rolesFicha={rolesFicha}
            onRefresh={() => cargar(periodoId || undefined)}
            onFeedback={setFeedback}
            onError={setError}
          />
        ) : tab === 2 ? (
          <FichasPeriodosPanel
            periodos={periodos}
            fichas={fichasAdmin}
            onRefresh={() => cargar(periodoId || undefined)}
            onFeedback={setFeedback}
            onError={setError}
          />
        ) : tab === 3 ? (
          <ImportacionFichasPanel
            periodos={periodos}
            periodoId={periodoId}
            usuarios={usuarios}
            onRefresh={() => cargar(periodoId || undefined)}
            onFeedback={setFeedback}
            onError={setError}
          />
        ) : (
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'grey.100' }}>
                  <TableCell><strong>Solicitante</strong></TableCell>
                  <TableCell><strong>Documento</strong></TableCell>
                  <TableCell><strong>Fichas declaradas</strong></TableCell>
                  <TableCell><strong>Estado</strong></TableCell>
                  <TableCell><strong>Fecha</strong></TableCell>
                  <TableCell align="right"><strong>Acciones</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {solicitudes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                      <Typography variant="body2" color="text.secondary">
                        No hay solicitudes de registro.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  solicitudes.map((s) => (
                    <TableRow key={s.id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {s.nombreCompleto}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {s.email}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {s.tipoDocumento} {s.numeroDocumento}
                      </TableCell>
                      <TableCell>{s.fichasDeclaradas || '—'}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          color={s.estado === 'APROBADA' ? 'success' : s.estado === 'RECHAZADA' ? 'error' : 'warning'}
                          label={s.estado}
                        />
                      </TableCell>
                      <TableCell>{formatFechaHora(s.createdAt)}</TableCell>
                      <TableCell align="right">
                        {s.estado === 'PENDIENTE' ? (
                          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => {
                                setSolDialog({ item: s, accion: 'APROBAR' });
                                setSolPassword('');
                                setSolObs('');
                              }}
                            >
                              Aprobar
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              onClick={() => {
                                setSolDialog({ item: s, accion: 'RECHAZAR' });
                                setSolObs('');
                              }}
                            >
                              Rechazar
                            </Button>
                          </Stack>
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            {s.observacionRevision || 'Revisada'}
                          </Typography>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Stack>

      {/* Diálogo para revisar soporte OneDrive */}
      <Dialog open={Boolean(reviewRow)} onClose={() => setReviewRow(null)} fullWidth maxWidth="sm">
        <DialogTitle>Revisar soporte — Ficha {reviewRow?.ficha.numero}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {reviewRow?.soporteVigente && (
              <>
                <Alert severity="info">
                  Abre el vínculo y comprueba manualmente que tengas permiso de lectura y que el reporte corresponda a la ficha. Abrir el enlace no equivale a verificarlo.
                </Alert>
                <Button
                  component="a"
                  href={reviewRow.soporteVigente.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="outlined"
                  endIcon={<OpenInNewIcon />}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  Abrir vínculo en OneDrive
                </Button>
              </>
            )}
            <TextField
              select
              label="Resultado de la revisión"
              value={reviewEstado}
              onChange={(e) => setReviewEstado(e.target.value as 'VERIFICADO' | 'DEVUELTO')}
              fullWidth
            >
              <MenuItem value="VERIFICADO">VERIFICADO (soporte accesible y correcto)</MenuItem>
              <MenuItem value="DEVUELTO">DEVUELTO (requiere corrección o permisos)</MenuItem>
            </TextField>
            <TextField
              label={reviewEstado === 'DEVUELTO' ? 'Observación (obligatoria)' : 'Observación (opcional)'}
              value={reviewObs}
              onChange={(e) => setReviewObs(e.target.value)}
              multiline
              minRows={3}
              required={reviewEstado === 'DEVUELTO'}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReviewRow(null)}>Cancelar</Button>
          <Button variant="contained" onClick={guardarRevision} disabled={reviewSaving}>
            {reviewSaving ? 'Guardando...' : 'Guardar revisión'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo para aprobar o rechazar solicitud de registro */}
      <Dialog open={Boolean(solDialog)} onClose={() => setSolDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>
          {solDialog?.accion === 'APROBAR' ? 'Aprobar solicitud de registro' : 'Rechazar solicitud de registro'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2">
              Solicitante: <strong>{solDialog?.item.nombreCompleto}</strong> ({solDialog?.item.email})
            </Typography>
            {solDialog?.accion === 'APROBAR' && (
              <TextField
                label="Contraseña temporal (mín. 8 caracteres, letras y números)"
                type="password"
                value={solPassword}
                onChange={(e) => setSolPassword(e.target.value)}
                required
                fullWidth
              />
            )}
            <TextField
              label={solDialog?.accion === 'RECHAZAR' ? 'Motivo del rechazo (obligatorio)' : 'Observación (opcional)'}
              value={solObs}
              onChange={(e) => setSolObs(e.target.value)}
              multiline
              minRows={2}
              required={solDialog?.accion === 'RECHAZAR'}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSolDialog(null)}>Cancelar</Button>
          <Button
            variant="contained"
            color={solDialog?.accion === 'RECHAZAR' ? 'error' : 'primary'}
            onClick={ejecutarAccionSolicitud}
            disabled={solSaving}
          >
            {solSaving ? 'Procesando...' : solDialog?.accion === 'APROBAR' ? 'Crear cuenta' : 'Rechazar'}
          </Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  );
}
