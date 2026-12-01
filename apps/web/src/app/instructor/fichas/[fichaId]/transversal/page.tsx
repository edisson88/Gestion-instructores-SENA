'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  Alert,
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
  IconButton,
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
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DeleteIcon from '@mui/icons-material/Delete';
import SaveIcon from '@mui/icons-material/Save';
import SendIcon from '@mui/icons-material/Send';
import { AppShell } from '@/components/AppShell';
import {
  EstadoInformeChip,
  formatFechaHora,
  RolAsignacionChip,
} from '@/components/StatusChips';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  isGestionRole,
  type EstadoInforme,
  type InformeTransversalDetalleResponse,
  type TipoDocumento,
} from '@/lib/types';

const TIPOS_DOC: TipoDocumento[] = ['CC', 'TI', 'CE', 'PPT', 'PASAPORTE', 'OTRO'];

function parseOptionalInt(value: string): { ok: true; value: number | null } | { ok: false } {
  const trimmed = value.trim();
  if (trimmed === '') return { ok: true, value: null };
  if (!/^\d+$/.test(trimmed)) return { ok: false };
  return { ok: true, value: Number(trimmed) };
}

function InformeTransversalContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams<{ fichaId: string }>();
  const searchParams = useSearchParams();
  const fichaId = params.fichaId;
  const periodoId = searchParams.get('periodoId') ?? '';
  const instructorIdQuery = searchParams.get('instructorId') ?? undefined;

  const [detalle, setDetalle] = useState<InformeTransversalDetalleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Campos generales
  const [cantAprendices, setCantAprendices] = useState('');
  const [competencias, setCompetencias] = useState('');
  const [observaciones, setObservaciones] = useState('');

  // Diálogo agregar aprendiz pendiente
  const [pendOpen, setPendOpen] = useState(false);
  const [pendTipoDoc, setPendTipoDoc] = useState<TipoDocumento>('CC');
  const [pendNumDoc, setPendNumDoc] = useState('');
  const [pendNombre, setPendNombre] = useState('');
  const [pendEvidencias, setPendEvidencias] = useState('');
  const [pendObs, setPendObs] = useState('');
  const [pendSaving, setPendSaving] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace('/login');
    else if (user.debeCambiarPassword) router.replace('/cambiar-password');
  }, [user, authLoading, router]);

  const sincronizar = (res: InformeTransversalDetalleResponse) => {
    setDetalle(res);
    setCantAprendices(
      res.informe?.cantidadAprendices !== null && res.informe?.cantidadAprendices !== undefined
        ? String(res.informe.cantidadAprendices)
        : '',
    );
    setCompetencias(res.informe?.competencias ?? '');
    setObservaciones(res.informe?.observaciones ?? '');
  };

  const cargar = useCallback(async () => {
    if (!fichaId || !periodoId) {
      setError('Falta el parámetro de periodo para consultar esta ficha.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.obtenerInformeTransversal(fichaId, periodoId, instructorIdQuery);
      sincronizar(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible cargar el informe transversal.');
    } finally {
      setLoading(false);
    }
  }, [fichaId, periodoId, instructorIdQuery]);

  useEffect(() => {
    if (!authLoading && user && !user.debeCambiarPassword) {
      void cargar();
    }
  }, [authLoading, user, cargar]);

  const guardarGeneral = async (estadoFinal: EstadoInforme) => {
    setError(null);
    setFeedback(null);
    const pApr = parseOptionalInt(cantAprendices);
    if (!pApr.ok) {
      setError('La cantidad de aprendices debe ser un número entero mayor o igual a cero (o vacío).');
      return;
    }
    setSaving(true);
    try {
      const res = await api.guardarInformeTransversal(fichaId, periodoId, {
        cantidadAprendices: pApr.value,
        competencias: competencias.trim() || null,
        observaciones: observaciones.trim() || null,
        estado: estadoFinal,
      });
      sincronizar(res);
      setFeedback(
        estadoFinal === 'ENVIADO'
          ? 'Informe enviado correctamente a Coordinación.'
          : 'Borrador guardado correctamente.',
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible guardar el informe.');
    } finally {
      setSaving(false);
    }
  };

  const guardarPendiente = async () => {
    setError(null);
    if (pendNumDoc.trim().length < 4 || pendNombre.trim().length < 3 || pendEvidencias.trim().length < 3) {
      setError('Completa documento, nombre del aprendiz y evidencias pendientes.');
      return;
    }
    setPendSaving(true);
    try {
      const res = await api.agregarAprendizPendienteTransversal(fichaId, periodoId, {
        tipoDocumentoAprendiz: pendTipoDoc,
        numeroDocumentoAprendiz: pendNumDoc.trim(),
        nombreAprendiz: pendNombre.trim(),
        evidenciasPendientes: pendEvidencias.trim(),
        observaciones: pendObs.trim() || null,
      });
      sincronizar(res);
      setPendOpen(false);
      setPendNumDoc('');
      setPendNombre('');
      setPendEvidencias('');
      setPendObs('');
      setFeedback('Aprendiz pendiente de evidencia registrado.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible registrar el aprendiz.');
    } finally {
      setPendSaving(false);
    }
  };

  const borrarPendiente = async (itemId: string) => {
    setError(null);
    try {
      const res = await api.eliminarAprendizPendienteTransversal(fichaId, periodoId, itemId);
      sincronizar(res);
      setFeedback('Registro eliminado.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible eliminar el registro.');
    }
  };

  if (authLoading || !user) return null;

  const esGestion = isGestionRole(user.rolSistema);
  const backHref = esGestion ? '/coordinacion' : '/instructor';
  const puedeEditar = Boolean(detalle?.puedeEditar);

  return (
    <AppShell title="Informe Transversal / Complementario / Etapa Productiva">
      <Stack spacing={3}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
        >
          <Button component={Link} href={backHref} startIcon={<ArrowBackIcon />} size="small">
            {esGestion ? 'Volver a Coordinación' : 'Volver a mis fichas'}
          </Button>
          {detalle && (
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <EstadoInformeChip estado={detalle.informe ? detalle.informe.estado : 'SIN_DILIGENCIAR'} />
              {(detalle.rolesInstructor.length > 0 ? detalle.rolesInstructor : detalle.misRoles).map((r) => (
                <RolAsignacionChip key={r} rol={r} />
              ))}
            </Stack>
          )}
        </Stack>

        {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
        {feedback && <Alert severity="success" onClose={() => setFeedback(null)}>{feedback}</Alert>}

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        ) : !detalle ? (
          <Alert severity="warning">No se encontró información para la ficha solicitada.</Alert>
        ) : (
          <>
            <Card>
              <CardContent>
                <Stack spacing={0.5}>
                  <Typography variant="h5" color="secondary">
                    Informe por ficha — Ficha {detalle.ficha.numero}
                  </Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 500 }}>
                    {detalle.ficha.programaFormacion}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Periodo: <strong>{detalle.periodo.codigo}</strong> ({detalle.periodo.nombre})
                    {detalle.instructor ? ` · Instructor: ${detalle.instructor.nombreCompleto}` : ''}
                  </Typography>
                  {detalle.informe && (
                    <Typography variant="caption" color="text.secondary">
                      Última actualización: {formatFechaHora(detalle.informe.updatedAt)}
                    </Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>

            {!puedeEditar && (
              <Alert severity="info">
                {esGestion
                  ? 'Vista de consulta para Coordinación.'
                  : detalle.periodo.estado !== 'ABIERTO'
                    ? 'El periodo de reporte está cerrado; el informe se muestra en modo solo lectura.'
                    : 'Solo instructores con rol Transversal, Complementario o Etapa Productiva en esta ficha pueden diligenciar este informe.'}
              </Alert>
            )}

            {/* 1. Datos generales */}
            <Card>
              <CardContent>
                <Stack spacing={2}>
                  <Typography variant="h6" color="secondary">
                    1. Registro general y competencias orientadas
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <TextField
                        label="Cantidad de aprendices atendidos"
                        type="number"
                        slotProps={{ htmlInput: { min: 0, step: 1 } }}
                        value={cantAprendices}
                        onChange={(e) => setCantAprendices(e.target.value)}
                        disabled={!puedeEditar}
                        fullWidth
                      />
                    </Grid>
                    <Grid size={12}>
                      <TextField
                        label="Competencias / resultados de aprendizaje orientados"
                        value={competencias}
                        onChange={(e) => setCompetencias(e.target.value)}
                        disabled={!puedeEditar}
                        multiline
                        minRows={2}
                        fullWidth
                      />
                    </Grid>
                    <Grid size={12}>
                      <TextField
                        label="Observaciones generales"
                        value={observaciones}
                        onChange={(e) => setObservaciones(e.target.value)}
                        disabled={!puedeEditar}
                        multiline
                        minRows={3}
                        fullWidth
                      />
                    </Grid>
                  </Grid>
                  {puedeEditar && (
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ justifyContent: 'flex-end' }}>
                      <Button
                        variant="outlined"
                        startIcon={<SaveIcon />}
                        disabled={saving}
                        onClick={() => guardarGeneral('BORRADOR')}
                      >
                        {saving ? 'Guardando...' : 'Guardar borrador'}
                      </Button>
                      <Button
                        variant="contained"
                        startIcon={<SendIcon />}
                        disabled={saving}
                        onClick={() => guardarGeneral('ENVIADO')}
                      >
                        {saving ? 'Enviando...' : 'Enviar informe a Coordinación'}
                      </Button>
                    </Stack>
                  )}
                </Stack>
              </CardContent>
            </Card>

            {/* 2. Aprendices pendientes de evidencia */}
            <Card>
              <CardContent>
                <Stack spacing={2}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                    sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
                  >
                    <Box>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Typography variant="h6" color="secondary">
                          2. Aprendices pendientes de evidencia
                        </Typography>
                        <Chip size="small" label={detalle.aprendicesPendientes.length} color="warning" variant="outlined" />
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        Registra cada aprendiz que tiene evidencias o actividades pendientes en tu área.
                      </Typography>
                    </Box>
                    {puedeEditar && (
                      <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={() => setPendOpen(true)}>
                        Agregar aprendiz
                      </Button>
                    )}
                  </Stack>

                  <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ bgcolor: 'grey.100' }}>
                          <TableCell><strong>Documento</strong></TableCell>
                          <TableCell><strong>Aprendiz</strong></TableCell>
                          <TableCell><strong>Evidencias pendientes</strong></TableCell>
                          <TableCell><strong>Observaciones</strong></TableCell>
                          {puedeEditar && <TableCell align="right"><strong>Acción</strong></TableCell>}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {detalle.aprendicesPendientes.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={puedeEditar ? 5 : 4} align="center" sx={{ py: 3 }}>
                              <Typography variant="body2" color="text.secondary">
                                No hay aprendices pendientes de evidencia registrados.
                              </Typography>
                            </TableCell>
                          </TableRow>
                        ) : (
                          detalle.aprendicesPendientes.map((a) => (
                            <TableRow key={a.id} hover>
                              <TableCell>{a.tipoDocumentoAprendiz} {a.numeroDocumentoAprendiz}</TableCell>
                              <TableCell sx={{ fontWeight: 500 }}>{a.nombreAprendiz}</TableCell>
                              <TableCell>{a.evidenciasPendientes}</TableCell>
                              <TableCell>{a.observaciones ?? '—'}</TableCell>
                              {puedeEditar && (
                                <TableCell align="right">
                                  <Tooltip title="Eliminar registro">
                                    <IconButton size="small" color="error" onClick={() => borrarPendiente(a.id)}>
                                      <DeleteIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                </TableCell>
                              )}
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Stack>
              </CardContent>
            </Card>
          </>
        )}
      </Stack>

      {/* Diálogo agregar aprendiz pendiente */}
      <Dialog open={pendOpen} onClose={() => setPendOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Agregar aprendiz pendiente de evidencia</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  select
                  label="Tipo doc."
                  value={pendTipoDoc}
                  onChange={(e) => setPendTipoDoc(e.target.value as TipoDocumento)}
                  fullWidth
                >
                  {TIPOS_DOC.map((t) => (
                    <MenuItem key={t} value={t}>{t}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 8 }}>
                <TextField
                  label="Número de documento"
                  value={pendNumDoc}
                  onChange={(e) => setPendNumDoc(e.target.value)}
                  required
                  fullWidth
                />
              </Grid>
            </Grid>
            <TextField
              label="Nombre completo del aprendiz"
              value={pendNombre}
              onChange={(e) => setPendNombre(e.target.value)}
              required
              fullWidth
            />
            <TextField
              label="Evidencias o actividades pendientes"
              value={pendEvidencias}
              onChange={(e) => setPendEvidencias(e.target.value)}
              required
              multiline
              minRows={2}
              fullWidth
            />
            <TextField
              label="Observaciones (opcional)"
              value={pendObs}
              onChange={(e) => setPendObs(e.target.value)}
              multiline
              minRows={2}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={guardarPendiente} disabled={pendSaving}>
            {pendSaving ? 'Guardando...' : 'Agregar'}
          </Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  );
}

export default function InformeTransversalPage() {
  return (
    <Suspense fallback={null}>
      <InformeTransversalContent />
    </Suspense>
  );
}
