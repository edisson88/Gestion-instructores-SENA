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
  const [mostrandoMiFormulario, setMostrandoMiFormulario] = useState(false);

  // Campos generales
  const [cantAprendices, setCantAprendices] = useState('');
  const [cantInscritos, setCantInscritos] = useState('');
  const [cantCertificados, setCantCertificados] = useState('');
  const [cantCancelados, setCantCancelados] = useState('');
  const [competencias, setCompetencias] = useState('');
  const [observaciones, setObservaciones] = useState('');

  // Diálogo confirmar eliminación de registro transversal
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    nombre: string;
    esPropio: boolean;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    if (res.diligenciado) setMostrandoMiFormulario(true);
    setCantAprendices(
      res.informe?.cantidadAprendices !== null && res.informe?.cantidadAprendices !== undefined
        ? String(res.informe.cantidadAprendices)
        : '',
    );
    setCantInscritos(
      res.informe?.cantidadInscritos !== null && res.informe?.cantidadInscritos !== undefined
        ? String(res.informe.cantidadInscritos)
        : '',
    );
    setCantCertificados(
      res.informe?.cantidadCertificados !== null && res.informe?.cantidadCertificados !== undefined
        ? String(res.informe.cantidadCertificados)
        : '',
    );
    setCantCancelados(
      res.informe?.cantidadCancelados !== null && res.informe?.cantidadCancelados !== undefined
        ? String(res.informe.cantidadCancelados)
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
    const pIns = parseOptionalInt(cantInscritos);
    const pCert = parseOptionalInt(cantCertificados);
    const pCanc = parseOptionalInt(cantCancelados);
    if (!pApr.ok || !pIns.ok || !pCert.ok || !pCanc.ok) {
      setError('Las cantidades de aprendices deben ser números enteros mayores o iguales a cero (o vacías).');
      return;
    }
    setSaving(true);
    try {
      const res = await api.guardarInformeTransversal(fichaId, periodoId, {
        cantidadAprendices: pApr.value,
        cantidadInscritos: pIns.value,
        cantidadCertificados: pCert.value,
        cantidadCancelados: pCanc.value,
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

  const confirmarEliminarInforme = async () => {
    if (!deleteTarget) return;
    setError(null);
    setFeedback(null);
    setDeleting(true);
    try {
      const res = await api.eliminarInformeTransversal(
        fichaId,
        periodoId,
        deleteTarget.id,
        instructorIdQuery,
      );
      sincronizar(res);
      if (deleteTarget.esPropio) {
        setMostrandoMiFormulario(false);
      }
      setDeleteTarget(null);
      setFeedback('Registro transversal eliminado correctamente.');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'No fue posible eliminar el registro transversal.',
      );
    } finally {
      setDeleting(false);
    }
  };

  if (authLoading || !user) return null;

  const esGestion = isGestionRole(user.rolSistema);
  const vistaConsolidadaFicha = esGestion && !instructorIdQuery;
  const backHref = esGestion ? '/coordinacion' : '/instructor';
  const puedeEditar = Boolean(detalle?.puedeEditar);
  const rolesActivos = detalle
    ? detalle.rolesInstructor.length > 0
      ? detalle.rolesInstructor
      : detalle.misRoles
    : [];
  const esComplementaria =
    !vistaConsolidadaFicha &&
    rolesActivos.includes('COMPLEMENTARIO') &&
    !rolesActivos.includes('TRANSVERSAL') &&
    !rolesActivos.includes('ETAPA_PRODUCTIVA');

  return (
    <AppShell title={esComplementaria ? 'Informe Complementaria' : 'Informe Transversal / Complementario / Etapa Productiva'}>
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
              {vistaConsolidadaFicha ? (
                <Chip
                  size="small"
                  color="secondary"
                  label={`${detalle.otrosInformes?.length ?? 0} registro(s) en la ficha`}
                />
              ) : (
                <>
                  <EstadoInformeChip estado={detalle.informe ? detalle.informe.estado : 'SIN_DILIGENCIAR'} />
                  {(detalle.rolesInstructor.length > 0 ? detalle.rolesInstructor : detalle.misRoles).map((r) => (
                    <RolAsignacionChip key={r} rol={r} />
                  ))}
                </>
              )}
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
                    {esComplementaria
                      ? `Informe Complementaria — Ficha ${detalle.ficha.numero}`
                      : `Informe por ficha — Ficha ${detalle.ficha.numero}`}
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

            {/* Mi registro transversal (oculto cuando coordinación abre la vista consolidada de la ficha) */}
            {vistaConsolidadaFicha ? null : puedeEditar && !detalle.diligenciado && !mostrandoMiFormulario ? (
              <Card sx={{ borderStyle: 'dashed', borderWidth: 1.5, borderColor: 'primary.main' }}>
                <CardContent>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={2}
                    sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
                  >
                    <Box>
                      <Typography variant="h6" color="secondary">
                        {esComplementaria
                          ? 'Tu registro de complementaria en esta ficha'
                          : 'Tu registro transversal en esta ficha'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {esComplementaria
                          ? `Aún no has diligenciado el informe de formación complementaria para esta ficha en el periodo ${detalle.periodo.codigo}. Haz clic en el botón para agregar los inscritos, certificados, cancelados y observaciones.`
                          : `Aún no has diligenciado tu aporte para esta ficha en el periodo ${detalle.periodo.codigo}. Haz clic en el botón para agregar tu registro general y aprendices pendientes de evidencia.`}
                      </Typography>
                    </Box>
                    <Button
                      variant="contained"
                      startIcon={<AddIcon />}
                      onClick={() => setMostrandoMiFormulario(true)}
                      sx={{ whiteSpace: 'nowrap' }}
                    >
                      {esComplementaria ? 'Agregar registro de complementaria' : 'Agregar mi registro'}
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* 1. Datos generales (diferenciado para Complementaria vs Transversal/Etapa Productiva) */}
                <Card>
                  <CardContent>
                    <Stack spacing={2}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                        <Typography variant="h6" color="secondary">
                          {esComplementaria
                            ? 'Registro de formación complementaria'
                            : '1. Registro general y competencias orientadas'}
                        </Typography>
                        {puedeEditar && <Chip size="small" color="primary" label="Tu registro" />}
                      </Stack>
                      {esComplementaria ? (
                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, sm: 4 }}>
                            <TextField
                              label="Cantidad de aprendices inscritos"
                              type="number"
                              slotProps={{ htmlInput: { min: 0, step: 1 } }}
                              value={cantInscritos}
                              onChange={(e) => setCantInscritos(e.target.value)}
                              disabled={!puedeEditar}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, sm: 4 }}>
                            <TextField
                              label="Cantidad de aprendices certificados"
                              type="number"
                              slotProps={{ htmlInput: { min: 0, step: 1 } }}
                              value={cantCertificados}
                              onChange={(e) => setCantCertificados(e.target.value)}
                              disabled={!puedeEditar}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, sm: 4 }}>
                            <TextField
                              label="Cantidad de aprendices cancelados"
                              type="number"
                              slotProps={{ htmlInput: { min: 0, step: 1 } }}
                              value={cantCancelados}
                              onChange={(e) => setCantCancelados(e.target.value)}
                              disabled={!puedeEditar}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={12}>
                            <TextField
                              label="Observaciones"
                              value={observaciones}
                              onChange={(e) => setObservaciones(e.target.value)}
                              disabled={!puedeEditar}
                              multiline
                              minRows={3}
                              fullWidth
                            />
                          </Grid>
                        </Grid>
                      ) : (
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
                      )}
                      {puedeEditar && (
                        <Stack
                          direction={{ xs: 'column', sm: 'row' }}
                          spacing={1.5}
                          sx={{
                            justifyContent: detalle.diligenciado && detalle.informe ? 'space-between' : 'flex-end',
                            alignItems: { xs: 'stretch', sm: 'center' },
                          }}
                        >
                          {detalle.diligenciado && detalle.informe && (
                            <Button
                              variant="outlined"
                              color="error"
                              startIcon={<DeleteIcon />}
                              disabled={saving || deleting}
                              onClick={() =>
                                setDeleteTarget({
                                  id: detalle.informe!.id,
                                  nombre: user.nombreCompleto,
                                  esPropio: true,
                                })
                              }
                            >
                              Eliminar mi registro
                            </Button>
                          )}
                          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                            <Button
                              variant="outlined"
                              startIcon={<SaveIcon />}
                              disabled={saving || deleting}
                              onClick={() => guardarGeneral('BORRADOR')}
                            >
                              {saving ? 'Guardando...' : 'Guardar borrador'}
                            </Button>
                            <Button
                              variant="contained"
                              startIcon={<SendIcon />}
                              disabled={saving || deleting}
                              onClick={() => guardarGeneral('ENVIADO')}
                            >
                              {saving ? 'Enviando...' : 'Enviar informe a Coordinación'}
                            </Button>
                          </Stack>
                        </Stack>
                      )}
                      {!puedeEditar && esGestion && detalle.informe && (
                        <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                          <Button
                            variant="outlined"
                            color="error"
                            size="small"
                            startIcon={<DeleteIcon />}
                            disabled={deleting}
                            onClick={() =>
                              setDeleteTarget({
                                id: detalle.informe!.id,
                                nombre: detalle.instructor?.nombreCompleto ?? 'este instructor',
                                esPropio: false,
                              })
                            }
                          >
                            Eliminar registro
                          </Button>
                        </Stack>
                      )}
                    </Stack>
                  </CardContent>
                </Card>

                {/* 2. Aprendices pendientes de evidencia (no aplica en Complementaria) */}
                {!esComplementaria && (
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
                )}
              </>
            )}

            {/* Registros de instructores transversales en la ficha (solo lectura) */}
            <Card sx={{ bgcolor: vistaConsolidadaFicha ? 'background.paper' : 'grey.50' }}>
              <CardContent>
                <Stack spacing={2}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    <Typography variant="h6" color="secondary">
                      {vistaConsolidadaFicha
                        ? 'Registros transversales de esta ficha'
                        : 'Registros de otros instructores en esta ficha'}
                    </Typography>
                    <Chip
                      size="small"
                      label={detalle.otrosInformes?.length ?? 0}
                      color="secondary"
                      variant="outlined"
                    />
                  </Stack>

                  {!detalle.otrosInformes || detalle.otrosInformes.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      {vistaConsolidadaFicha
                        ? 'Aún ningún instructor transversal ha diligenciado información para esta ficha en este periodo.'
                        : 'Aún no hay registros diligenciados por otros instructores transversales en esta ficha para este periodo.'}
                    </Typography>
                  ) : (
                    <Stack spacing={2}>
                      {detalle.otrosInformes.map((otro) => {
                        const otroEsComp =
                          (otro.roles.includes('COMPLEMENTARIO') &&
                            !otro.roles.includes('TRANSVERSAL') &&
                            !otro.roles.includes('ETAPA_PRODUCTIVA')) ||
                          otro.cantidadInscritos !== null && otro.cantidadInscritos !== undefined ||
                          otro.cantidadCertificados !== null && otro.cantidadCertificados !== undefined ||
                          otro.cantidadCancelados !== null && otro.cantidadCancelados !== undefined;

                        return (
                        <Paper key={otro.id} variant="outlined" sx={{ p: 2, bgcolor: 'background.paper' }}>
                          <Stack spacing={1.5}>
                            <Stack
                              direction={{ xs: 'column', sm: 'row' }}
                              spacing={1}
                              sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
                            >
                              <Box>
                                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                                  {otro.instructor.nombreCompleto}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {otro.instructor.email} · Actualizado: {formatFechaHora(otro.updatedAt)}
                                </Typography>
                              </Box>
                              <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                                {otro.roles.map((r) => (
                                  <RolAsignacionChip key={r} rol={r} />
                                ))}
                                <EstadoInformeChip estado={otro.estado} />
                                {esGestion && (
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="error"
                                    startIcon={<DeleteIcon fontSize="small" />}
                                    disabled={deleting}
                                    onClick={() =>
                                      setDeleteTarget({
                                        id: otro.id,
                                        nombre: otro.instructor.nombreCompleto,
                                        esPropio: false,
                                      })
                                    }
                                    sx={{ ml: 0.5 }}
                                  >
                                    Eliminar registro
                                  </Button>
                                )}
                              </Stack>
                            </Stack>

                            {otroEsComp ? (
                              <Grid container spacing={1.5}>
                                <Grid size={{ xs: 4 }}>
                                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                    Aprendices inscritos
                                  </Typography>
                                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                    {otro.cantidadInscritos !== null && otro.cantidadInscritos !== undefined
                                      ? otro.cantidadInscritos
                                      : 'Sin diligenciar'}
                                  </Typography>
                                </Grid>
                                <Grid size={{ xs: 4 }}>
                                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                    Aprendices certificados
                                  </Typography>
                                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                    {otro.cantidadCertificados !== null && otro.cantidadCertificados !== undefined
                                      ? otro.cantidadCertificados
                                      : 'Sin diligenciar'}
                                  </Typography>
                                </Grid>
                                <Grid size={{ xs: 4 }}>
                                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                    Aprendices cancelados
                                  </Typography>
                                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                    {otro.cantidadCancelados !== null && otro.cantidadCancelados !== undefined
                                      ? otro.cantidadCancelados
                                      : 'Sin diligenciar'}
                                  </Typography>
                                </Grid>
                                {otro.observaciones && (
                                  <Grid size={12}>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                      Observaciones
                                    </Typography>
                                    <Typography variant="body2">{otro.observaciones}</Typography>
                                  </Grid>
                                )}
                              </Grid>
                            ) : (
                              <>
                                <Grid container spacing={1.5}>
                                  <Grid size={{ xs: 12, sm: 3 }}>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                      Aprendices atendidos
                                    </Typography>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                      {otro.cantidadAprendices !== null ? otro.cantidadAprendices : 'Sin diligenciar'}
                                    </Typography>
                                  </Grid>
                                  <Grid size={{ xs: 12, sm: 9 }}>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                      Competencias / resultados orientados
                                    </Typography>
                                    <Typography variant="body2">
                                      {otro.competencias || 'Sin registro'}
                                    </Typography>
                                  </Grid>
                                  {otro.observaciones && (
                                    <Grid size={12}>
                                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                        Observaciones generales
                                      </Typography>
                                      <Typography variant="body2">{otro.observaciones}</Typography>
                                    </Grid>
                                  )}
                                </Grid>

                                <Box>
                                  <Typography variant="caption" color="secondary" sx={{ fontWeight: 700, display: 'block', mb: 0.75 }}>
                                    Aprendices pendientes de evidencia ({otro.aprendicesPendientes.length})
                                  </Typography>
                                  {otro.aprendicesPendientes.length === 0 ? (
                                    <Typography variant="caption" color="text.secondary">
                                      Sin aprendices pendientes registrados por este instructor.
                                    </Typography>
                                  ) : (
                                    <TableContainer component={Paper} variant="outlined">
                                      <Table size="small">
                                        <TableHead>
                                          <TableRow sx={{ bgcolor: 'grey.100' }}>
                                            <TableCell><strong>Documento</strong></TableCell>
                                            <TableCell><strong>Aprendiz</strong></TableCell>
                                            <TableCell><strong>Evidencias pendientes</strong></TableCell>
                                            <TableCell><strong>Observaciones</strong></TableCell>
                                          </TableRow>
                                        </TableHead>
                                        <TableBody>
                                          {otro.aprendicesPendientes.map((a) => (
                                            <TableRow key={a.id}>
                                              <TableCell>{a.tipoDocumentoAprendiz} {a.numeroDocumentoAprendiz}</TableCell>
                                              <TableCell sx={{ fontWeight: 500 }}>{a.nombreAprendiz}</TableCell>
                                              <TableCell>{a.evidenciasPendientes}</TableCell>
                                              <TableCell>{a.observaciones ?? '—'}</TableCell>
                                            </TableRow>
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </TableContainer>
                                  )}
                                </Box>
                              </>
                            )}
                          </Stack>
                        </Paper>
                        );
                      })}
                    </Stack>
                  )}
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

      {/* Diálogo confirmar eliminación de registro transversal */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>¿Eliminar registro transversal?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {deleteTarget?.esPropio
              ? 'Esta acción eliminará tu registro general y todos los aprendices pendientes de evidencia que registraste en esta ficha para este periodo.'
              : `Esta acción eliminará el registro transversal de ${deleteTarget?.nombre ?? 'este instructor'} y todos los aprendices pendientes de evidencia asociados en esta ficha.`}
          </Typography>
          <Typography variant="body2" color="error" sx={{ mt: 1.5, fontWeight: 500 }}>
            Esta acción no se puede deshacer.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)} disabled={deleting}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={confirmarEliminarInforme}
            disabled={deleting}
          >
            {deleting ? 'Eliminando...' : 'Eliminar'}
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
