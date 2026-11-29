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
  Divider,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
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
import type { MisFichasResponse, Periodo } from '@/lib/types';

export default function InstructorHomePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [periodoId, setPeriodoId] = useState<string>('');
  const [data, setData] = useState<MisFichasResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace('/login');
    else if (user.debeCambiarPassword) router.replace('/cambiar-password');
    else if (user.rolSistema !== 'INSTRUCTOR') router.replace('/coordinacion');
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
    if (!authLoading && user?.rolSistema === 'INSTRUCTOR' && !user.debeCambiarPassword) {
      void cargar(periodoId || undefined);
    }
  }, [authLoading, user, periodoId, cargar]);

  if (authLoading || !user || user.rolSistema !== 'INSTRUCTOR') {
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

        {error && <Alert severity="error">{error}</Alert>}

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
                    <Button
                      component={Link}
                      href={`/instructor/fichas/${item.ficha.id}?periodoId=${data.periodo!.id}`}
                      variant="contained"
                      size="small"
                      startIcon={<EditNoteIcon />}
                    >
                      Diligenciar juicios SOFIA Plus
                    </Button>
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
    </AppShell>
  );
}
