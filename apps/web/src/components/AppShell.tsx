'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  AppBar,
  Box,
  Button,
  Chip,
  Container,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import SchoolIcon from '@mui/icons-material/School';
import { useAuth } from '@/lib/auth-context';
import { isGestionRole } from '@/lib/types';

export function AppShell({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.default',
        overflowX: 'clip',
      }}
    >
      <AppBar position="sticky" color="secondary" elevation={1}>
        <Toolbar sx={{ gap: 1.5, flexWrap: 'wrap', py: 0.5 }}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', cursor: 'pointer', mr: 'auto' }}
            onClick={() => router.push(isGestionRole(user?.rolSistema) ? '/coordinacion' : '/instructor')}
          >
            <SchoolIcon sx={{ color: 'primary.light' }} />
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.1 }}>
                Informes Finales SENA
              </Typography>
              {title && (
                <Typography variant="caption" sx={{ opacity: 0.85, display: 'block' }}>
                  {title}
                </Typography>
              )}
            </Box>
          </Stack>

          {user && (
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Box sx={{ textAlign: 'right', display: { xs: 'none', sm: 'block' } }}>
                <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                  {user.nombreCompleto}
                </Typography>
                <Typography variant="caption" sx={{ opacity: 0.8 }}>
                  {user.email}
                </Typography>
              </Box>
              <Chip
                size="small"
                color={user.rolSistema === 'ADMIN' ? 'warning' : 'primary'}
                label={
                  user.rolSistemaNombre ??
                  (user.rolSistema === 'ADMIN'
                    ? 'Administrador'
                    : user.rolSistema === 'COORDINADOR'
                      ? 'Coordinación'
                      : 'Instructor')
                }
              />
              <Button
                color="inherit"
                size="small"
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
              >
                Salir
              </Button>
            </Stack>
          )}
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ py: { xs: 2, sm: 3 }, px: { xs: 1.5, sm: 2.5, md: 3 }, flex: 1 }}>
        {children}
      </Container>

      <Box component="footer" sx={{ py: 2, textAlign: 'center', color: 'text.secondary' }}>
        <Typography variant="caption">
          Informes Finales de Instructores y Coordinación SENA · Soportes alojados en OneDrive institucional
        </Typography>
      </Box>
    </Box>
  );
}
