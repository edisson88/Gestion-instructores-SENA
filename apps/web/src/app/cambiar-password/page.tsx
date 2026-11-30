'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Box, Button, Card, CardContent, Container, Stack, TextField, Typography } from '@mui/material';
import { AppShell } from '@/components/AppShell';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { isGestionRole } from '@/lib/types';

export default function CambiarPasswordPage() {
  const { user, loading, refreshMe } = useAuth();
  const router = useRouter();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [user, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (nueva !== confirmacion) {
      setError('La confirmación no coincide con la nueva contraseña.');
      return;
    }
    setSubmitting(true);
    try {
      await api.cambiarPassword(actual, nueva);
      const updated = await refreshMe();
      if (isGestionRole(updated?.rolSistema)) router.replace('/coordinacion');
      else router.replace('/instructor');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible actualizar la contraseña.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell title="Cambio obligatorio de contraseña">
      <Container maxWidth="xs">
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="h6" color="secondary">
                  Actualiza tu contraseña
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Tu cuenta tiene una contraseña temporal. Define una nueva (mínimo 8 caracteres, combinando letras y números) para continuar.
                </Typography>
              </Box>
              {error && <Alert severity="error">{error}</Alert>}
              <Box component="form" onSubmit={handleSubmit}>
                <Stack spacing={2}>
                  <TextField
                    label="Contraseña actual"
                    type="password"
                    value={actual}
                    onChange={(e) => setActual(e.target.value)}
                    required
                    fullWidth
                  />
                  <TextField
                    label="Nueva contraseña"
                    type="password"
                    value={nueva}
                    onChange={(e) => setNueva(e.target.value)}
                    required
                    fullWidth
                  />
                  <TextField
                    label="Confirmar nueva contraseña"
                    type="password"
                    value={confirmacion}
                    onChange={(e) => setConfirmacion(e.target.value)}
                    required
                    fullWidth
                  />
                  <Button type="submit" variant="contained" size="large" disabled={submitting}>
                    {submitting ? 'Guardando...' : 'Guardar nueva contraseña'}
                  </Button>
                </Stack>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </AppShell>
  );
}
