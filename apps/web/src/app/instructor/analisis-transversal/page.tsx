'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import SaveIcon from '@mui/icons-material/Save';
import SendIcon from '@mui/icons-material/Send';
import { AppShell } from '@/components/AppShell';
import { EstadoInformeChip, formatFechaHora } from '@/components/StatusChips';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  isGestionRole,
  type AnalisisTransversalDetalleResponse,
  type EstadoInforme,
} from '@/lib/types';

function AnalisisTransversalContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const periodoId = searchParams.get('periodoId') ?? '';
  const instructorIdQuery = searchParams.get('instructorId') ?? undefined;

  const [detalle, setDetalle] = useState<AnalisisTransversalDetalleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [analisisGeneral, setAnalisisGeneral] = useState('');
  const [dificultades, setDificultades] = useState('');
  const [recomendaciones, setRecomendaciones] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace('/login');
    else if (user.debeCambiarPassword) router.replace('/cambiar-password');
  }, [user, authLoading, router]);

  const sincronizar = (res: AnalisisTransversalDetalleResponse) => {
    setDetalle(res);
    setAnalisisGeneral(res.analisis?.analisisGeneral ?? '');
    setDificultades(res.analisis?.dificultades ?? '');
    setRecomendaciones(res.analisis?.recomendaciones ?? '');
  };

  const cargar = useCallback(async () => {
    if (!periodoId) {
      setError('Falta el parámetro de periodo.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.obtenerAnalisisTransversal(periodoId, instructorIdQuery);
      sincronizar(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible cargar el análisis general.');
    } finally {
      setLoading(false);
    }
  }, [periodoId, instructorIdQuery]);

  useEffect(() => {
    if (!authLoading && user && !user.debeCambiarPassword) {
      void cargar();
    }
  }, [authLoading, user, cargar]);

  const guardar = async (estadoFinal: EstadoInforme) => {
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const res = await api.guardarAnalisisTransversal(periodoId, {
        analisisGeneral: analisisGeneral.trim() || null,
        dificultades: dificultades.trim() || null,
        recomendaciones: recomendaciones.trim() || null,
        estado: estadoFinal,
      });
      sincronizar(res);
      setFeedback(
        estadoFinal === 'ENVIADO'
          ? 'Análisis general del periodo enviado correctamente a Coordinación.'
          : 'Borrador guardado correctamente.',
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible guardar el análisis.');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user) return null;

  const esGestion = isGestionRole(user.rolSistema);
  const backHref = esGestion ? '/coordinacion' : '/instructor';
  const puedeEditar = Boolean(detalle?.puedeEditar);

  return (
    <AppShell title="Análisis general del periodo">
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
            <EstadoInformeChip estado={detalle.analisis ? detalle.analisis.estado : 'SIN_DILIGENCIAR'} />
          )}
        </Stack>

        {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
        {feedback && <Alert severity="success" onClose={() => setFeedback(null)}>{feedback}</Alert>}

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        ) : !detalle ? (
          <Alert severity="warning">No se encontró información del análisis solicitado.</Alert>
        ) : (
          <>
            <Card>
              <CardContent>
                <Typography variant="h5" color="secondary">
                  Análisis general del periodo — {detalle.periodo.codigo}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {detalle.periodo.nombre} · Instructor: <strong>{detalle.instructor.nombreCompleto}</strong>
                </Typography>
                {detalle.analisis && (
                  <Typography variant="caption" color="text.secondary">
                    Última actualización: {formatFechaHora(detalle.analisis.updatedAt)}
                  </Typography>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack spacing={2}>
                  <TextField
                    label="Análisis general del periodo (todas las fichas atendidas)"
                    value={analisisGeneral}
                    onChange={(e) => setAnalisisGeneral(e.target.value)}
                    disabled={!puedeEditar}
                    multiline
                    minRows={4}
                    fullWidth
                  />
                  <TextField
                    label="Dificultades presentadas"
                    value={dificultades}
                    onChange={(e) => setDificultades(e.target.value)}
                    disabled={!puedeEditar}
                    multiline
                    minRows={3}
                    fullWidth
                  />
                  <TextField
                    label="Recomendaciones y oportunidades de mejora"
                    value={recomendaciones}
                    onChange={(e) => setRecomendaciones(e.target.value)}
                    disabled={!puedeEditar}
                    multiline
                    minRows={3}
                    fullWidth
                  />
                  {puedeEditar && (
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ justifyContent: 'flex-end' }}>
                      <Button
                        variant="outlined"
                        startIcon={<SaveIcon />}
                        disabled={saving}
                        onClick={() => guardar('BORRADOR')}
                      >
                        {saving ? 'Guardando...' : 'Guardar borrador'}
                      </Button>
                      <Button
                        variant="contained"
                        startIcon={<SendIcon />}
                        disabled={saving}
                        onClick={() => guardar('ENVIADO')}
                      >
                        {saving ? 'Enviando...' : 'Enviar análisis a Coordinación'}
                      </Button>
                    </Stack>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </>
        )}
      </Stack>
    </AppShell>
  );
}

export default function AnalisisTransversalPage() {
  return (
    <Suspense fallback={null}>
      <AnalisisTransversalContent />
    </Suspense>
  );
}
