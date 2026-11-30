'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SchoolIcon from '@mui/icons-material/School';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { isGestionRole } from '@/lib/types';

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      if (user.debeCambiarPassword) router.replace('/cambiar-password');
      else if (isGestionRole(user.rolSistema)) router.replace('/coordinacion');
      else router.replace('/instructor');
    }
  }, [user, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const logged = await login(email.trim(), password);
      if (logged.debeCambiarPassword) router.replace('/cambiar-password');
      else if (isGestionRole(logged.rolSistema)) router.replace('/coordinacion');
      else router.replace('/instructor');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        bgcolor: 'background.default',
        py: 4,
      }}
    >
      <Container maxWidth="xs">
        <Card elevation={0}>
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Stack spacing={2.5}>
              <Stack spacing={1} sx={{ alignItems: 'center', textAlign: 'center' }}>
                <SchoolIcon color="primary" sx={{ fontSize: 44 }} />
                <Typography variant="h5" color="secondary">
                  Informes Finales SENA
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Ingreso para instructores y coordinación académica
                </Typography>
              </Stack>

              {error && <Alert severity="error">{error}</Alert>}

              <Box component="form" onSubmit={handleSubmit}>
                <Stack spacing={2}>
                  <TextField
                    label="Correo electrónico"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    fullWidth
                    autoComplete="email"
                  />
                  <TextField
                    label="Contraseña"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    fullWidth
                    autoComplete="current-password"
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    fullWidth
                    disabled={submitting}
                  >
                    {submitting ? 'Ingresando...' : 'Iniciar sesión'}
                  </Button>
                </Stack>
              </Box>

              <Divider />

              <Stack spacing={1} sx={{ textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  ¿Eres instructor y aún no recibiste credenciales?
                </Typography>
                <Button component={Link} href="/solicitar-acceso" variant="outlined" color="secondary" fullWidth>
                  Solicitar registro de cuenta
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
