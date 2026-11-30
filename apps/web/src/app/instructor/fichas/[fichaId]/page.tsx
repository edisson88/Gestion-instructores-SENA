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
  CircularProgress,
  Divider,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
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
import { isGestionRole, type EstadoInforme, type JuicioDetalleResponse } from '@/lib/types';

function parseOptionalInt(value: string): { ok: true; value: number | null } | { ok: false; error: string } {
  const trimmed = value.trim();
  if (trimmed === '') return { ok: true, value: null };
  if (!/^\d+$/.test(trimmed)) return { ok: false, error: 'Debe ser un número entero mayor o igual a cero.' };
  return { ok: true, value: Number(trimmed) };
}

function JuiciosFormContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams<{ fichaId: string }>();
  const searchParams = useSearchParams();
  const fichaId = params.fichaId;
  const periodoId = searchParams.get('periodoId') ?? '';

  const [detalle, setDetalle] = useState<JuicioDetalleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Campos del formulario (string vacío = null "sin diligenciar"; "0" = cero explícito)
  const [fechaCorte, setFechaCorte] = useState('');
  const [evaluados, setEvaluados] = useState('');
  const [completos, setCompletos] = useState('');
  const [pendientes, setPendientes] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [estado, setEstado] = useState<EstadoInforme>('BORRADOR');
  const [urlSoporte, setUrlSoporte] = useState('');
  const [descripcionSoporte, setDescripcionSoporte] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace('/login');
    else if (user.debeCambiarPassword) router.replace('/cambiar-password');
  }, [user, authLoading, router]);

  const cargar = useCallback(async () => {
    if (!fichaId || !periodoId) {
      setError('Falta el parámetro de periodo para consultar esta ficha.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.obtenerJuicios(fichaId, periodoId);
      setDetalle(res);
      setFechaCorte(res.juicio?.fechaCorte ?? '');
      setEvaluados(res.juicio?.cantidadEvaluados !== null && res.juicio?.cantidadEvaluados !== undefined ? String(res.juicio.cantidadEvaluados) : '');
      setCompletos(res.juicio?.cantidadJuiciosCompletos !== null && res.juicio?.cantidadJuiciosCompletos !== undefined ? String(res.juicio.cantidadJuiciosCompletos) : '');
      setPendientes(res.juicio?.cantidadJuiciosPendientes !== null && res.juicio?.cantidadJuiciosPendientes !== undefined ? String(res.juicio.cantidadJuiciosPendientes) : '');
      setObservaciones(res.juicio?.observaciones ?? '');
      setEstado(res.juicio?.estado ?? 'BORRADOR');
      setUrlSoporte(res.soporteVigente?.url ?? '');
      setDescripcionSoporte(res.soporteVigente?.descripcion ?? '');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible cargar la ficha.');
    } finally {
      setLoading(false);
    }
  }, [fichaId, periodoId]);

  useEffect(() => {
    if (!authLoading && user && !user.debeCambiarPassword) {
      void cargar();
    }
  }, [authLoading, user, cargar]);

  const guardar = async (estadoDestino: EstadoInforme) => {
    setError(null);
    setSavedMsg(null);

    const pEv = parseOptionalInt(evaluados);
    if (!pEv.ok) return setError(`Aprendices evaluados: ${pEv.error}`);
    const pCom = parseOptionalInt(completos);
    if (!pCom.ok) return setError(`Juicios completos: ${pCom.error}`);
    const pPen = parseOptionalInt(pendientes);
    if (!pPen.ok) return setError(`Juicios pendientes: ${pPen.error}`);

    const urlTrim = urlSoporte.trim();
    if (urlTrim && !urlTrim.startsWith('https://')) {
      return setError('La URL del soporte en OneDrive debe comenzar con https://');
    }

    setSaving(true);
    try {
      const res = await api.guardarJuicios(fichaId, periodoId, {
        fechaCorte: fechaCorte || null,
        cantidadEvaluados: pEv.value,
        cantidadJuiciosCompletos: pCom.value,
        cantidadJuiciosPendientes: pPen.value,
        observaciones: observaciones.trim() || null,
        estado: estadoDestino,
        urlSoporte: urlTrim || null,
        descripcionSoporte: descripcionSoporte.trim() || null,
      });
      setDetalle(res);
      setEstado(res.juicio?.estado ?? estadoDestino);
      setSavedMsg(
        estadoDestino === 'ENVIADO'
          ? 'Informe de juicios evaluativos guardado y marcado como ENVIADO.'
          : 'Borrador guardado correctamente.',
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible guardar el registro.');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user) return null;

  return (
    <AppShell title="Juicios evaluativos SOFIA Plus">
      <Stack spacing={3}>
        <Box>
          <Button
            component={Link}
            href={isGestionRole(user.rolSistema) ? '/coordinacion' : '/instructor'}
            startIcon={<ArrowBackIcon />}
            size="small"
          >
            Volver al listado
          </Button>
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        ) : !detalle ? (
          <Alert severity="error">{error ?? 'No se encontró la información solicitada.'}</Alert>
        ) : (
          <>
            <Card>
              <CardContent>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1.5}
                  sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
                >
                  <Box>
                    <Typography variant="h5" color="secondary">
                      Ficha {detalle.ficha.numero} — Juicios evaluativos en SOFIA Plus
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {detalle.ficha.programaFormacion}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Periodo {detalle.periodo.codigo} ({detalle.periodo.nombre}) ·{' '}
                      {detalle.periodo.estado === 'ABIERTO' ? 'Abierto para edición' : 'Periodo cerrado'}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                    {detalle.misRoles.map((r) => (
                      <RolAsignacionChip key={r} rol={r} />
                    ))}
                    <EstadoInformeChip estado={detalle.juicio ? detalle.juicio.estado : 'SIN_DILIGENCIAR'} />
                  </Stack>
                </Stack>
              </CardContent>
            </Card>

            {error && <Alert severity="error">{error}</Alert>}
            {savedMsg && <Alert severity="success">{savedMsg}</Alert>}

            {!detalle.puedeEditar && (
              <Alert severity="info">
                Vista de solo lectura. Solo un instructor asignado a esta ficha en un periodo abierto puede editar este formulario.
              </Alert>
            )}

            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 7 }}>
                <Card>
                  <CardContent>
                    <Stack spacing={2.5}>
                      <Box>
                        <Typography variant="h6" color="secondary">
                          Conteos manuales (SOFIA Plus)
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          Todos los valores se digitan manualmente desde el reporte de juicios de SOFIA Plus. Deja un campo vacío si aún está <em>sin diligenciar</em>; escribe <strong>0</strong> solo cuando el conteo real sea cero.
                        </Typography>
                      </Box>

                      <TextField
                        label="Fecha de corte del reporte SOFIA Plus"
                        type="date"
                        value={fechaCorte}
                        onChange={(e) => setFechaCorte(e.target.value)}
                        slotProps={{ inputLabel: { shrink: true } }}
                        disabled={!detalle.puedeEditar}
                        fullWidth
                      />

                      <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 4 }}>
                          <TextField
                            label="Total juicios a la fecha"
                            type="number"
                            slotProps={{ htmlInput: { min: 0, step: 1 } }}
                            value={evaluados}
                            onChange={(e) => setEvaluados(e.target.value)}
                            helperText={
                              evaluados === ''
                                ? 'Resultados de aprendizaje vistos a la fecha (sin diligenciar)'
                                : 'Resultados de aprendizaje vistos a la fecha'
                            }
                            disabled={!detalle.puedeEditar}
                            fullWidth
                          />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                          <TextField
                            label="Con juicios completos"
                            type="number"
                            slotProps={{ htmlInput: { min: 0, step: 1 } }}
                            value={completos}
                            onChange={(e) => setCompletos(e.target.value)}
                            helperText={
                              completos === ''
                                ? 'Aprendices con todos los juicios vistos completos (sin diligenciar)'
                                : 'Aprendices con todos los juicios vistos completos'
                            }
                            disabled={!detalle.puedeEditar}
                            fullWidth
                          />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                          <TextField
                            label="Con juicios pendientes"
                            type="number"
                            slotProps={{ htmlInput: { min: 0, step: 1 } }}
                            value={pendientes}
                            onChange={(e) => setPendientes(e.target.value)}
                            helperText={
                              pendientes === ''
                                ? 'Aprendices a los que les faltan juicios por calificar (sin diligenciar)'
                                : 'Aprendices a los que les faltan juicios por calificar'
                            }
                            disabled={!detalle.puedeEditar}
                            fullWidth
                          />
                        </Grid>
                      </Grid>

                      <TextField
                        label="Observaciones"
                        value={observaciones}
                        onChange={(e) => setObservaciones(e.target.value)}
                        multiline
                        minRows={3}
                        disabled={!detalle.puedeEditar}
                        fullWidth
                      />

                      <TextField
                        select
                        label="Estado del informe"
                        value={estado}
                        onChange={(e) => setEstado(e.target.value as EstadoInforme)}
                        disabled={!detalle.puedeEditar}
                        sx={{ maxWidth: 260 }}
                      >
                        <MenuItem value="BORRADOR">Borrador (en diligenciamiento)</MenuItem>
                        <MenuItem value="ENVIADO">Enviado / Finalizado</MenuItem>
                      </TextField>

                      {detalle.juicio && (
                        <Typography variant="caption" color="text.secondary">
                          Última actualización: {formatFechaHora(detalle.juicio.updatedAt)}
                          {detalle.juicio.actualizadoPor ? ` por ${detalle.juicio.actualizadoPor.nombreCompleto}` : ''}
                          {detalle.juicio.enviadoEn ? ` · Enviado: ${formatFechaHora(detalle.juicio.enviadoEn)}` : ''}
                        </Typography>
                      )}

                      {detalle.puedeEditar && (
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                          <Button
                            variant="outlined"
                            color="secondary"
                            startIcon={<SaveIcon />}
                            disabled={saving}
                            onClick={() => guardar('BORRADOR')}
                          >
                            Guardar borrador
                          </Button>
                          <Button
                            variant="contained"
                            startIcon={<SendIcon />}
                            disabled={saving}
                            onClick={() => guardar('ENVIADO')}
                          >
                            Guardar y enviar informe
                          </Button>
                        </Stack>
                      )}
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>

              <Grid size={{ xs: 12, md: 5 }}>
                <Card>
                  <CardContent>
                    <Stack spacing={2}>
                      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="h6" color="secondary">
                          Soporte en OneDrive
                        </Typography>
                        <EstadoSoporteChip estado={detalle.soporteVigente?.estado ?? null} />
                      </Stack>

                      <Alert severity="info" sx={{ fontSize: '0.85rem' }}>
                        <strong>¿Cómo compartir el soporte?</strong>
                        <ol style={{ margin: '6px 0 0 18px', padding: 0 }}>
                          <li>Sube el reporte descargado de SOFIA Plus a tu OneDrive institucional.</li>
                          <li>Haz clic en <em>Compartir</em> y otorga permiso de <strong>Lectura</strong> a Coordinación Académica.</li>
                          <li>Copia el vínculo <code>https://...</code> y pégalo abajo. Esta aplicación no almacena el archivo.</li>
                        </ol>
                      </Alert>

                      <TextField
                        label="URL HTTPS del reporte en OneDrive"
                        placeholder="https://sena4-my.sharepoint.com/..."
                        value={urlSoporte}
                        onChange={(e) => setUrlSoporte(e.target.value)}
                        disabled={!detalle.puedeEditar}
                        fullWidth
                      />

                      <TextField
                        label="Nota del soporte (opcional)"
                        placeholder="Ej. Reporte de juicios descargado el 28/11"
                        value={descripcionSoporte}
                        onChange={(e) => setDescripcionSoporte(e.target.value)}
                        disabled={!detalle.puedeEditar}
                        fullWidth
                      />

                      {urlSoporte.trim().startsWith('https://') && (
                        <Stack spacing={0.5}>
                          <Button
                            component="a"
                            href={urlSoporte.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            variant="outlined"
                            size="small"
                            endIcon={<OpenInNewIcon />}
                            sx={{ alignSelf: 'flex-start' }}
                          >
                            Abrir vínculo en nueva pestaña
                          </Button>
                          <Typography variant="caption" color="text.secondary">
                            Nota: abrir el vínculo desde tu navegador no verifica automáticamente que Coordinación tenga permiso de lectura.
                          </Typography>
                        </Stack>
                      )}

                      {detalle.soporteVigente && (
                        <>
                          <Divider />
                          <Stack spacing={0.75}>
                            <Typography variant="subtitle2">Revisión de coordinación</Typography>
                            <Typography variant="caption" color="text.secondary">
                              Registrado: {formatFechaHora(detalle.soporteVigente.createdAt)}
                              {detalle.soporteVigente.registradoPor
                                ? ` por ${detalle.soporteVigente.registradoPor.nombreCompleto}`
                                : ''}
                            </Typography>
                            {detalle.soporteVigente.revisadoEn && (
                              <Typography variant="caption" color="text.secondary">
                                Revisado: {formatFechaHora(detalle.soporteVigente.revisadoEn)}
                                {detalle.soporteVigente.revisadoPor
                                  ? ` por ${detalle.soporteVigente.revisadoPor.nombreCompleto}`
                                  : ''}
                              </Typography>
                            )}
                            {detalle.soporteVigente.observacionRevision && (
                              <Alert
                                severity={detalle.soporteVigente.estado === 'DEVUELTO' ? 'warning' : 'success'}
                                sx={{ py: 0.5 }}
                              >
                                {detalle.soporteVigente.observacionRevision}
                              </Alert>
                            )}
                          </Stack>
                        </>
                      )}
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </>
        )}
      </Stack>
    </AppShell>
  );
}

export default function InstructorFichaJuiciosPage() {
  return (
    <Suspense
      fallback={
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      }
    >
      <JuiciosFormContent />
    </Suspense>
  );
}
