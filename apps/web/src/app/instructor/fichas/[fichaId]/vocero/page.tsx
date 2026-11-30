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
  Divider,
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
import FactCheckIcon from '@mui/icons-material/FactCheck';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import SaveIcon from '@mui/icons-material/Save';
import SendIcon from '@mui/icons-material/Send';
import { AppShell } from '@/components/AppShell';
import {
  EstadoInformeChip,
  EstadoSoporteChip,
  formatFechaHora,
  RolAsignacionChip,
} from '@/components/StatusChips';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  isGestionRole,
  type EstadoInforme,
  type InformeVoceroDetalleResponse,
  type SoporteResumen,
  type TipoDocumento,
  type TipoSoporteVocero,
} from '@/lib/types';

const TIPOS_DOC: TipoDocumento[] = ['CC', 'TI', 'CE', 'PPT', 'PASAPORTE', 'OTRO'];

const SOPORTES_VOCERO_META: { tipo: TipoSoporteVocero; titulo: string; ayuda: string }[] = [
  {
    tipo: 'REGISTRO_VOCERO',
    titulo: 'Soporte general del registro del vocero',
    ayuda: 'Archivo o carpeta consolidada en OneDrive institucional con el informe general.',
  },
  {
    tipo: 'REPORTE_CANCELACION',
    titulo: 'Soporte de reportados para cancelación',
    ayuda: 'Actas, citaciones o evidencias de los aprendices reportados para cancelación.',
  },
  {
    tipo: 'CONDICIONAMIENTO',
    titulo: 'Soporte de condicionamientos sin levantar',
    ayuda: 'Planes de mejoramiento o actas de condicionamiento vigentes.',
  },
  {
    tipo: 'ANALISIS_VOCERO',
    titulo: 'Soporte del análisis del vocero',
    ayuda: 'Documento de análisis o seguimiento pedagógico (si aplica).',
  },
];

function parseOptionalInt(value: string): { ok: true; value: number | null } | { ok: false } {
  const trimmed = value.trim();
  if (trimmed === '') return { ok: true, value: null };
  if (!/^\d+$/.test(trimmed)) return { ok: false };
  return { ok: true, value: Number(trimmed) };
}

function InformeVoceroContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams<{ fichaId: string }>();
  const searchParams = useSearchParams();
  const fichaId = params.fichaId;
  const periodoId = searchParams.get('periodoId') ?? '';

  const [detalle, setDetalle] = useState<InformeVoceroDetalleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Campos generales + análisis
  const [cantAprendices, setCantAprendices] = useState('');
  const [cantActivos, setCantActivos] = useState('');
  const [obsGenerales, setObsGenerales] = useState('');
  const [fortalezas, setFortalezas] = useState('');
  const [dificultades, setDificultades] = useState('');
  const [acciones, setAcciones] = useState('');
  const [analisisGeneral, setAnalisisGeneral] = useState('');

  // Diálogo agregar cancelación
  const [cancOpen, setCancOpen] = useState(false);
  const [cancTipoDoc, setCancTipoDoc] = useState<TipoDocumento>('CC');
  const [cancNumDoc, setCancNumDoc] = useState('');
  const [cancNombre, setCancNombre] = useState('');
  const [cancMotivo, setCancMotivo] = useState('');
  const [cancFecha, setCancFecha] = useState('');
  const [cancObs, setCancObs] = useState('');
  const [cancSaving, setCancSaving] = useState(false);

  // Diálogo agregar condicionamiento
  const [condOpen, setCondOpen] = useState(false);
  const [condTipoDoc, setCondTipoDoc] = useState<TipoDocumento>('CC');
  const [condNumDoc, setCondNumDoc] = useState('');
  const [condNombre, setCondNombre] = useState('');
  const [condDesc, setCondDesc] = useState('');
  const [condFecha, setCondFecha] = useState('');
  const [condObs, setCondObs] = useState('');
  const [condSaving, setCondSaving] = useState(false);

  // Diálogo registrar soporte OneDrive
  const [sopTipo, setSopTipo] = useState<TipoSoporteVocero | null>(null);
  const [sopUrl, setSopUrl] = useState('');
  const [sopDesc, setSopDesc] = useState('');
  const [sopSaving, setSopSaving] = useState(false);

  // Diálogo revisión soporte (para Coordinación/Admin)
  const [reviewSoporte, setReviewSoporte] = useState<SoporteResumen | null>(null);
  const [reviewEstado, setReviewEstado] = useState<'VERIFICADO' | 'DEVUELTO'>('VERIFICADO');
  const [reviewObs, setReviewObs] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace('/login');
    else if (user.debeCambiarPassword) router.replace('/cambiar-password');
  }, [user, authLoading, router]);

  const sincronizarFormulario = (res: InformeVoceroDetalleResponse) => {
    setDetalle(res);
    setCantAprendices(
      res.informe?.cantidadAprendices !== null && res.informe?.cantidadAprendices !== undefined
        ? String(res.informe.cantidadAprendices)
        : '',
    );
    setCantActivos(
      res.informe?.cantidadActivos !== null && res.informe?.cantidadActivos !== undefined
        ? String(res.informe.cantidadActivos)
        : '',
    );
    setObsGenerales(res.informe?.observacionesGenerales ?? '');
    setFortalezas(res.analisis?.fortalezas ?? '');
    setDificultades(res.analisis?.dificultades ?? '');
    setAcciones(res.analisis?.acciones ?? '');
    setAnalisisGeneral(res.analisis?.analisisGeneral ?? '');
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
      const res = await api.obtenerInformeVocero(fichaId, periodoId);
      sincronizarFormulario(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible cargar el Informe del Vocero.');
    } finally {
      setLoading(false);
    }
  }, [fichaId, periodoId]);

  useEffect(() => {
    if (!authLoading && user && !user.debeCambiarPassword) {
      void cargar();
    }
  }, [authLoading, user, cargar]);

  const guardarGeneral = async (estadoFinal: EstadoInforme) => {
    if (!fichaId || !periodoId) return;
    setError(null);
    setFeedback(null);

    const pApr = parseOptionalInt(cantAprendices);
    const pAct = parseOptionalInt(cantActivos);
    if (!pApr.ok || !pAct.ok) {
      setError('Las cantidades de aprendices deben ser números enteros mayores o iguales a cero (o vacías).');
      return;
    }

    setSaving(true);
    try {
      const res = await api.guardarInformeVocero(fichaId, periodoId, {
        cantidadAprendices: pApr.value,
        cantidadActivos: pAct.value,
        observacionesGenerales: obsGenerales.trim() || null,
        estado: estadoFinal,
        analisis: {
          fortalezas: fortalezas.trim() || null,
          dificultades: dificultades.trim() || null,
          acciones: acciones.trim() || null,
          analisisGeneral: analisisGeneral.trim() || null,
        },
      });
      sincronizarFormulario(res);
      setFeedback(
        estadoFinal === 'ENVIADO'
          ? 'Informe del Vocero enviado correctamente a Coordinación.'
          : 'Borrador del Informe del Vocero guardado correctamente.',
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible guardar el informe.');
    } finally {
      setSaving(false);
    }
  };

  const guardarCancelacion = async () => {
    setError(null);
    if (cancNumDoc.trim().length < 4 || cancNombre.trim().length < 3 || cancMotivo.trim().length < 3) {
      setError('Completa documento, nombre del aprendiz y motivo para reportar la cancelación.');
      return;
    }
    setCancSaving(true);
    try {
      const res = await api.agregarCancelacionVocero(fichaId, periodoId, {
        tipoDocumentoAprendiz: cancTipoDoc,
        numeroDocumentoAprendiz: cancNumDoc.trim(),
        nombreAprendiz: cancNombre.trim(),
        motivo: cancMotivo.trim(),
        fechaReporte: cancFecha || null,
        observaciones: cancObs.trim() || null,
      });
      sincronizarFormulario(res);
      setCancOpen(false);
      setCancNumDoc('');
      setCancNombre('');
      setCancMotivo('');
      setCancFecha('');
      setCancObs('');
      setFeedback('Aprendiz reportado para cancelación registrado.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible registrar la cancelación.');
    } finally {
      setCancSaving(false);
    }
  };

  const borrarCancelacion = async (itemId: string) => {
    setError(null);
    try {
      const res = await api.eliminarCancelacionVocero(fichaId, periodoId, itemId);
      sincronizarFormulario(res);
      setFeedback('Registro de cancelación eliminado.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible eliminar el registro.');
    }
  };

  const guardarCondicionamiento = async () => {
    setError(null);
    if (condNumDoc.trim().length < 4 || condNombre.trim().length < 3 || condDesc.trim().length < 3) {
      setError('Completa documento, nombre del aprendiz y descripción del condicionamiento.');
      return;
    }
    setCondSaving(true);
    try {
      const res = await api.agregarCondicionamientoVocero(fichaId, periodoId, {
        tipoDocumentoAprendiz: condTipoDoc,
        numeroDocumentoAprendiz: condNumDoc.trim(),
        nombreAprendiz: condNombre.trim(),
        descripcion: condDesc.trim(),
        fechaCondicionamiento: condFecha || null,
        observaciones: condObs.trim() || null,
      });
      sincronizarFormulario(res);
      setCondOpen(false);
      setCondNumDoc('');
      setCondNombre('');
      setCondDesc('');
      setCondFecha('');
      setCondObs('');
      setFeedback('Condicionamiento sin levantar registrado.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible registrar el condicionamiento.');
    } finally {
      setCondSaving(false);
    }
  };

  const borrarCondicionamiento = async (itemId: string) => {
    setError(null);
    try {
      const res = await api.eliminarCondicionamientoVocero(fichaId, periodoId, itemId);
      sincronizarFormulario(res);
      setFeedback('Condicionamiento eliminado.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible eliminar el condicionamiento.');
    }
  };

  const abrirSoporteDialog = (tipo: TipoSoporteVocero) => {
    const actual = detalle?.soportesVigentes.find((s) => s.tipoSoporte === tipo);
    setSopTipo(tipo);
    setSopUrl(actual?.url ?? '');
    setSopDesc(actual?.descripcion ?? '');
  };

  const guardarSoporte = async () => {
    if (!sopTipo) return;
    setError(null);
    if (!sopUrl.trim().startsWith('https://')) {
      setError('El vínculo de soporte en OneDrive debe comenzar con https://.');
      return;
    }
    setSopSaving(true);
    try {
      const res = await api.registrarSoporteVocero(fichaId, periodoId, {
        tipoSoporte: sopTipo,
        url: sopUrl.trim(),
        descripcion: sopDesc.trim() || null,
      });
      sincronizarFormulario(res);
      setSopTipo(null);
      setFeedback('Vínculo de soporte OneDrive registrado en estado PENDIENTE de revisión.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible registrar el vínculo de soporte.');
    } finally {
      setSopSaving(false);
    }
  };

  const guardarRevisionSoporte = async () => {
    if (!reviewSoporte) return;
    setError(null);
    setReviewSaving(true);
    try {
      await api.revisarSoporte(reviewSoporte.id, reviewEstado, reviewObs.trim() || undefined);
      setReviewSoporte(null);
      setFeedback(`Soporte marcado como ${reviewEstado}.`);
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible guardar la revisión del soporte.');
    } finally {
      setReviewSaving(false);
    }
  };

  if (authLoading || !user) return null;

  const esGestion = isGestionRole(user.rolSistema);
  const backHref = esGestion ? '/coordinacion' : '/instructor';
  const puedeEditar = Boolean(detalle?.puedeEditar);

  return (
    <AppShell title="Informe del Vocero">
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
              {detalle.misRoles.map((r) => (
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
            {/* Encabezado de ficha */}
            <Card>
              <CardContent>
                <Stack spacing={0.5}>
                  <Typography variant="h5" color="secondary">
                    Informe del Vocero — Ficha {detalle.ficha.numero}
                  </Typography>
                  <Typography variant="subtitle1" sx={{ fontWeight: 500 }}>
                    {detalle.ficha.programaFormacion}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Periodo: <strong>{detalle.periodo.codigo}</strong> ({detalle.periodo.nombre}) ·{' '}
                    {[detalle.ficha.nivelFormacion, detalle.ficha.jornada, detalle.ficha.sede]
                      .filter(Boolean)
                      .join(' · ') || 'Sin detalles adicionales'}
                  </Typography>
                  {detalle.informe && (
                    <Typography variant="caption" color="text.secondary">
                      Última actualización: {formatFechaHora(detalle.informe.updatedAt)}
                      {detalle.informe.actualizadoPor
                        ? ` por ${detalle.informe.actualizadoPor.nombreCompleto}`
                        : ''}
                    </Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>

            {!puedeEditar && (
              <Alert severity="info">
                {esGestion
                  ? 'Vista de consulta para Coordinación. Puedes revisar y validar los soportes OneDrive desde la sección inferior.'
                  : detalle.periodo.estado !== 'ABIERTO'
                    ? 'El periodo de reporte está cerrado; el informe se muestra en modo solo lectura.'
                    : 'Solo el instructor asignado con rol Vocero en esta ficha puede editar este informe.'}
              </Alert>
            )}

            {/* 1. Datos generales y Análisis del Vocero */}
            <Card>
              <CardContent>
                <Stack spacing={2.5}>
                  <Box>
                    <Typography variant="h6" color="secondary">
                      1. Resumen general y análisis del vocero
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Los conteos son enteros ≥ 0 (deja vacío si está sin diligenciar).
                    </Typography>
                  </Box>

                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <TextField
                        label="Cantidad de aprendices"
                        type="number"
                        slotProps={{ htmlInput: { min: 0, step: 1 } }}
                        value={cantAprendices}
                        onChange={(e) => setCantAprendices(e.target.value)}
                        disabled={!puedeEditar}
                        fullWidth
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <TextField
                        label="Aprendices activos"
                        type="number"
                        slotProps={{ htmlInput: { min: 0, step: 1 } }}
                        value={cantActivos}
                        onChange={(e) => setCantActivos(e.target.value)}
                        disabled={!puedeEditar}
                        fullWidth
                      />
                    </Grid>
                    <Grid size={12}>
                      <TextField
                        label="Observaciones generales del periodo"
                        value={obsGenerales}
                        onChange={(e) => setObsGenerales(e.target.value)}
                        disabled={!puedeEditar}
                        multiline
                        minRows={2}
                        fullWidth
                      />
                    </Grid>
                  </Grid>

                  <Divider />

                  <Typography variant="subtitle1" color="secondary" sx={{ fontWeight: 600 }}>
                    Análisis del vocero
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, md: 6 }}>
                      <TextField
                        label="Fortalezas del grupo"
                        value={fortalezas}
                        onChange={(e) => setFortalezas(e.target.value)}
                        disabled={!puedeEditar}
                        multiline
                        minRows={3}
                        fullWidth
                      />
                    </Grid>
                    <Grid size={{ xs: 12, md: 6 }}>
                      <TextField
                        label="Dificultades identificadas"
                        value={dificultades}
                        onChange={(e) => setDificultades(e.target.value)}
                        disabled={!puedeEditar}
                        multiline
                        minRows={3}
                        fullWidth
                      />
                    </Grid>
                    <Grid size={{ xs: 12, md: 6 }}>
                      <TextField
                        label="Acciones realizadas / propuestas"
                        value={acciones}
                        onChange={(e) => setAcciones(e.target.value)}
                        disabled={!puedeEditar}
                        multiline
                        minRows={3}
                        fullWidth
                      />
                    </Grid>
                    <Grid size={{ xs: 12, md: 6 }}>
                      <TextField
                        label="Análisis general"
                        value={analisisGeneral}
                        onChange={(e) => setAnalisisGeneral(e.target.value)}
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

            {/* 2. Aprendices reportados para cancelación */}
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
                          2. Aprendices reportados para cancelación
                        </Typography>
                        <Chip size="small" label={detalle.reportesCancelacion.length} color="error" variant="outlined" />
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        Un registro por aprendiz reportado en este periodo.
                      </Typography>
                    </Box>
                    {puedeEditar && (
                      <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={() => setCancOpen(true)}>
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
                          <TableCell><strong>Motivo</strong></TableCell>
                          <TableCell><strong>Fecha reporte</strong></TableCell>
                          <TableCell><strong>Observaciones</strong></TableCell>
                          {puedeEditar && <TableCell align="right"><strong>Acción</strong></TableCell>}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {detalle.reportesCancelacion.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={puedeEditar ? 6 : 5} align="center" sx={{ py: 3 }}>
                              <Typography variant="body2" color="text.secondary">
                                No hay aprendices reportados para cancelación.
                              </Typography>
                            </TableCell>
                          </TableRow>
                        ) : (
                          detalle.reportesCancelacion.map((r) => (
                            <TableRow key={r.id} hover>
                              <TableCell>{r.tipoDocumentoAprendiz} {r.numeroDocumentoAprendiz}</TableCell>
                              <TableCell sx={{ fontWeight: 500 }}>{r.nombreAprendiz}</TableCell>
                              <TableCell>{r.motivo}</TableCell>
                              <TableCell>{r.fechaReporte ?? '—'}</TableCell>
                              <TableCell>{r.observaciones ?? '—'}</TableCell>
                              {puedeEditar && (
                                <TableCell align="right">
                                  <Tooltip title="Eliminar registro">
                                    <IconButton size="small" color="error" onClick={() => borrarCancelacion(r.id)}>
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

            {/* 3. Condicionamientos sin levantar */}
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
                          3. Condicionamientos sin levantar
                        </Typography>
                        <Chip size="small" label={detalle.condicionamientos.length} color="warning" variant="outlined" />
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        Aprendices con condicionamiento académico o disciplinario pendiente de levantar.
                      </Typography>
                    </Box>
                    {puedeEditar && (
                      <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={() => setCondOpen(true)}>
                        Agregar condicionamiento
                      </Button>
                    )}
                  </Stack>

                  <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ bgcolor: 'grey.100' }}>
                          <TableCell><strong>Documento</strong></TableCell>
                          <TableCell><strong>Aprendiz</strong></TableCell>
                          <TableCell><strong>Descripción</strong></TableCell>
                          <TableCell><strong>Fecha</strong></TableCell>
                          <TableCell><strong>Observaciones</strong></TableCell>
                          {puedeEditar && <TableCell align="right"><strong>Acción</strong></TableCell>}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {detalle.condicionamientos.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={puedeEditar ? 6 : 5} align="center" sx={{ py: 3 }}>
                              <Typography variant="body2" color="text.secondary">
                                No hay condicionamientos sin levantar registrados.
                              </Typography>
                            </TableCell>
                          </TableRow>
                        ) : (
                          detalle.condicionamientos.map((c) => (
                            <TableRow key={c.id} hover>
                              <TableCell>{c.tipoDocumentoAprendiz} {c.numeroDocumentoAprendiz}</TableCell>
                              <TableCell sx={{ fontWeight: 500 }}>{c.nombreAprendiz}</TableCell>
                              <TableCell>{c.descripcion}</TableCell>
                              <TableCell>{c.fechaCondicionamiento ?? '—'}</TableCell>
                              <TableCell>{c.observaciones ?? '—'}</TableCell>
                              {puedeEditar && (
                                <TableCell align="right">
                                  <Tooltip title="Eliminar condicionamiento">
                                    <IconButton size="small" color="error" onClick={() => borrarCondicionamiento(c.id)}>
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

            {/* 4. Soportes OneDrive */}
            <Card>
              <CardContent>
                <Stack spacing={2}>
                  <Box>
                    <Typography variant="h6" color="secondary">
                      4. Vínculos de soporte en OneDrive institucional
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Solo se guardan URLs HTTPS. Comparte los archivos en modo lectura con Coordinación Académica antes de pegar el enlace.
                    </Typography>
                  </Box>

                  <Grid container spacing={2}>
                    {SOPORTES_VOCERO_META.map((meta) => {
                      const vigente = detalle.soportesVigentes.find((s) => s.tipoSoporte === meta.tipo) ?? null;
                      return (
                        <Grid key={meta.tipo} size={{ xs: 12, md: 6 }}>
                          <Paper variant="outlined" sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                              <Typography variant="subtitle2" color="secondary">
                                {meta.titulo}
                              </Typography>
                              <EstadoSoporteChip estado={vigente?.estado ?? null} />
                            </Stack>
                            <Typography variant="caption" color="text.secondary">
                              {meta.ayuda}
                            </Typography>
                            {vigente?.descripcion && (
                              <Typography variant="body2">{vigente.descripcion}</Typography>
                            )}
                            {vigente?.estado === 'DEVUELTO' && vigente.observacionRevision && (
                              <Alert severity="warning" sx={{ py: 0.25 }}>
                                <strong>Devuelto:</strong> {vigente.observacionRevision}
                              </Alert>
                            )}
                            <Stack direction="row" spacing={1} sx={{ mt: 'auto', pt: 1, flexWrap: 'wrap', gap: 1 }}>
                              {vigente && (
                                <Button
                                  component="a"
                                  href={vigente.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  size="small"
                                  variant="outlined"
                                  endIcon={<OpenInNewIcon />}
                                >
                                  Abrir vínculo
                                </Button>
                              )}
                              {puedeEditar && (
                                <Button size="small" variant="contained" onClick={() => abrirSoporteDialog(meta.tipo)}>
                                  {vigente ? 'Reemplazar vínculo' : 'Registrar vínculo'}
                                </Button>
                              )}
                              {esGestion && vigente && (
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="secondary"
                                  startIcon={<FactCheckIcon />}
                                  onClick={() => {
                                    setReviewSoporte(vigente);
                                    setReviewEstado(vigente.estado === 'DEVUELTO' ? 'DEVUELTO' : 'VERIFICADO');
                                    setReviewObs(vigente.observacionRevision ?? '');
                                  }}
                                >
                                  Revisar
                                </Button>
                              )}
                            </Stack>
                          </Paper>
                        </Grid>
                      );
                    })}
                  </Grid>
                </Stack>
              </CardContent>
            </Card>
          </>
        )}
      </Stack>

      {/* Diálogo agregar cancelación */}
      <Dialog open={cancOpen} onClose={() => setCancOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Reportar aprendiz para cancelación</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  select
                  label="Tipo doc."
                  value={cancTipoDoc}
                  onChange={(e) => setCancTipoDoc(e.target.value as TipoDocumento)}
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
                  value={cancNumDoc}
                  onChange={(e) => setCancNumDoc(e.target.value)}
                  required
                  fullWidth
                />
              </Grid>
            </Grid>
            <TextField
              label="Nombre completo del aprendiz"
              value={cancNombre}
              onChange={(e) => setCancNombre(e.target.value)}
              required
              fullWidth
            />
            <TextField
              label="Motivo de cancelación"
              value={cancMotivo}
              onChange={(e) => setCancMotivo(e.target.value)}
              required
              multiline
              minRows={2}
              fullWidth
            />
            <TextField
              label="Fecha del reporte (opcional)"
              type="date"
              slotProps={{ inputLabel: { shrink: true } }}
              value={cancFecha}
              onChange={(e) => setCancFecha(e.target.value)}
              fullWidth
            />
            <TextField
              label="Observaciones (opcional)"
              value={cancObs}
              onChange={(e) => setCancObs(e.target.value)}
              multiline
              minRows={2}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={guardarCancelacion} disabled={cancSaving}>
            {cancSaving ? 'Guardando...' : 'Agregar'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo agregar condicionamiento */}
      <Dialog open={condOpen} onClose={() => setCondOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Registrar condicionamiento sin levantar</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  select
                  label="Tipo doc."
                  value={condTipoDoc}
                  onChange={(e) => setCondTipoDoc(e.target.value as TipoDocumento)}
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
                  value={condNumDoc}
                  onChange={(e) => setCondNumDoc(e.target.value)}
                  required
                  fullWidth
                />
              </Grid>
            </Grid>
            <TextField
              label="Nombre completo del aprendiz"
              value={condNombre}
              onChange={(e) => setCondNombre(e.target.value)}
              required
              fullWidth
            />
            <TextField
              label="Descripción del condicionamiento"
              value={condDesc}
              onChange={(e) => setCondDesc(e.target.value)}
              required
              multiline
              minRows={2}
              fullWidth
            />
            <TextField
              label="Fecha del condicionamiento (opcional)"
              type="date"
              slotProps={{ inputLabel: { shrink: true } }}
              value={condFecha}
              onChange={(e) => setCondFecha(e.target.value)}
              fullWidth
            />
            <TextField
              label="Observaciones (opcional)"
              value={condObs}
              onChange={(e) => setCondObs(e.target.value)}
              multiline
              minRows={2}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCondOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={guardarCondicionamiento} disabled={condSaving}>
            {condSaving ? 'Guardando...' : 'Agregar'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo registrar soporte OneDrive */}
      <Dialog open={Boolean(sopTipo)} onClose={() => setSopTipo(null)} fullWidth maxWidth="sm">
        <DialogTitle>
          {SOPORTES_VOCERO_META.find((m) => m.tipo === sopTipo)?.titulo ?? 'Registrar soporte OneDrive'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity="info">
              Pega el enlace compartido en lectura desde tu OneDrive institucional (debe iniciar con <strong>https://</strong>).
            </Alert>
            <TextField
              label="URL del soporte en OneDrive (HTTPS)"
              value={sopUrl}
              onChange={(e) => setSopUrl(e.target.value)}
              placeholder="https://sena4-my.sharepoint.com/..."
              required
              fullWidth
            />
            <TextField
              label="Descripción breve (opcional)"
              value={sopDesc}
              onChange={(e) => setSopDesc(e.target.value)}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSopTipo(null)}>Cancelar</Button>
          <Button variant="contained" onClick={guardarSoporte} disabled={sopSaving}>
            {sopSaving ? 'Guardando...' : 'Guardar vínculo'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo revisión de soporte (Coordinación / Admin) */}
      <Dialog open={Boolean(reviewSoporte)} onClose={() => setReviewSoporte(null)} fullWidth maxWidth="sm">
        <DialogTitle>Revisar soporte del vocero</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {reviewSoporte && (
              <Button
                component="a"
                href={reviewSoporte.url}
                target="_blank"
                rel="noopener noreferrer"
                variant="outlined"
                endIcon={<OpenInNewIcon />}
                sx={{ alignSelf: 'flex-start' }}
              >
                Abrir vínculo en OneDrive
              </Button>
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
          <Button onClick={() => setReviewSoporte(null)}>Cancelar</Button>
          <Button variant="contained" onClick={guardarRevisionSoporte} disabled={reviewSaving}>
            {reviewSaving ? 'Guardando...' : 'Guardar revisión'}
          </Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  );
}

export default function InformeVoceroPage() {
  return (
    <Suspense fallback={null}>
      <InformeVoceroContent />
    </Suspense>
  );
}
