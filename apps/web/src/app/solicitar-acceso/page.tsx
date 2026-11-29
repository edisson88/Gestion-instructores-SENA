'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { api, ApiError } from '@/lib/api';
import type { TipoDocumento } from '@/lib/types';

const TIPOS_DOC: { value: TipoDocumento; label: string }[] = [
  { value: 'CC', label: 'Cédula de ciudadanía (CC)' },
  { value: 'CE', label: 'Cédula de extranjería (CE)' },
  { value: 'PPT', label: 'Permiso por Protección Temporal (PPT)' },
  { value: 'PASAPORTE', label: 'Pasaporte' },
  { value: 'TI', label: 'Tarjeta de identidad (TI)' },
  { value: 'OTRO', label: 'Otro' },
];

export default function SolicitarAccesoPage() {
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [tipoDocumento, setTipoDocumento] = useState<TipoDocumento>('CC');
  const [numeroDocumento, setNumeroDocumento] = useState('');
  const [telefono, setTelefono] = useState('');
  const [areaFormacion, setAreaFormacion] = useState('');
  const [fichasDeclaradas, setFichasDeclaradas] = useState('');
  const [mensaje, setMensaje] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.crearSolicitudRegistro({
        nombreCompleto,
        email,
        tipoDocumento,
        numeroDocumento,
        telefono: telefono || undefined,
        areaFormacion: areaFormacion || undefined,
        fichasDeclaradas: fichasDeclaradas || undefined,
        mensaje: mensaje || undefined,
      });
      setSuccessMsg(res.aviso);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No fue posible registrar la solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 4 }}>
      <Container maxWidth="sm">
        <Stack spacing={2}>
          <Box>
            <Button component={Link} href="/login" startIcon={<ArrowBackIcon />} size="small">
              Volver al inicio de sesión
            </Button>
          </Box>

          <Card>
            <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
              <Stack spacing={2.5}>
                <Box>
                  <Typography variant="h5" color="secondary" gutterBottom>
                    Solicitud de registro de instructor
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Completa este formulario únicamente si no recibiste credenciales de acceso.
                  </Typography>
                </Box>

                <Alert severity="info">
                  Enviar esta solicitud <strong>no habilita el acceso a los datos</strong>. Quedará en estado{' '}
                  <strong>PENDIENTE</strong> hasta que Coordinación Académica confirme tu identidad y asigne tu rol y fichas.
                </Alert>

                {error && <Alert severity="error">{error}</Alert>}
                {successMsg ? (
                  <Stack spacing={2}>
                    <Alert severity="success">{successMsg}</Alert>
                    <Button component={Link} href="/login" variant="contained">
                      Ir al inicio de sesión
                    </Button>
                  </Stack>
                ) : (
                  <Box component="form" onSubmit={handleSubmit}>
                    <Stack spacing={2}>
                      <TextField
                        label="Nombre completo"
                        value={nombreCompleto}
                        onChange={(e) => setNombreCompleto(e.target.value)}
                        required
                        fullWidth
                      />
                      <TextField
                        label="Correo institucional o de contacto"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        fullWidth
                      />
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                        <TextField
                          select
                          label="Tipo de documento"
                          value={tipoDocumento}
                          onChange={(e) => setTipoDocumento(e.target.value as TipoDocumento)}
                          sx={{ minWidth: 200 }}
                        >
                          {TIPOS_DOC.map((t) => (
                            <MenuItem key={t.value} value={t.value}>
                              {t.label}
                            </MenuItem>
                          ))}
                        </TextField>
                        <TextField
                          label="Número de documento"
                          value={numeroDocumento}
                          onChange={(e) => setNumeroDocumento(e.target.value)}
                          required
                          fullWidth
                        />
                      </Stack>
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                        <TextField
                          label="Teléfono (opcional)"
                          value={telefono}
                          onChange={(e) => setTelefono(e.target.value)}
                          fullWidth
                        />
                        <TextField
                          label="Área de formación (opcional)"
                          value={areaFormacion}
                          onChange={(e) => setAreaFormacion(e.target.value)}
                          fullWidth
                        />
                      </Stack>
                      <TextField
                        label="Fichas a cargo declaradas (informativo)"
                        placeholder="Ej. 2900001 (Vocero), 2900002 (Transversal)"
                        value={fichasDeclaradas}
                        onChange={(e) => setFichasDeclaradas(e.target.value)}
                        fullWidth
                      />
                      <TextField
                        label="Observaciones para coordinación (opcional)"
                        value={mensaje}
                        onChange={(e) => setMensaje(e.target.value)}
                        multiline
                        minRows={2}
                        fullWidth
                      />
                      <Button type="submit" variant="contained" size="large" disabled={submitting}>
                        {submitting ? 'Enviando solicitud...' : 'Enviar solicitud de registro'}
                      </Button>
                    </Stack>
                  </Box>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Stack>
      </Container>
    </Box>
  );
}
