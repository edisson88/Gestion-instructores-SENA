'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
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
  Typography,
} from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { EstadoInformeChip, formatFechaHora } from '@/components/StatusChips';
import type { CoordinacionDashboardResponse, EstadoDiligenciamiento } from '@/lib/types';

type FiltroEstadoVocero = 'TODOS' | EstadoDiligenciamiento;

interface Props {
  dashboard: CoordinacionDashboardResponse | null;
}

export function InformesVoceroPanel({ dashboard }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstadoVocero>('TODOS');

  const mv = dashboard?.metricasVocero;
  const periodo = dashboard?.periodo;
  const fichas = dashboard?.fichas ?? [];

  const filasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return fichas.filter((row) => {
      const est: EstadoDiligenciamiento = row.informeVocero?.estado ?? 'SIN_DILIGENCIAR';
      if (filtroEstado !== 'TODOS' && est !== filtroEstado) return false;
      if (!q) return true;
      return (
        row.ficha.numero.toLowerCase().includes(q) ||
        row.ficha.programaFormacion.toLowerCase().includes(q) ||
        (row.vocero?.nombreCompleto ?? '').toLowerCase().includes(q)
      );
    });
  }, [fichas, busqueda, filtroEstado]);

  if (!periodo || !mv) {
    return (
      <Alert severity="info">
        No hay periodos de reporte creados aún.
      </Alert>
    );
  }

  return (
    <Stack spacing={2.5}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Avance informes del vocero
              </Typography>
              <Typography variant="h5" color="secondary">
                {mv.diligenciados} / {mv.totalFichas}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Enviados: {mv.enviados} · Borrador: {mv.borrador} · Sin diligenciar: {mv.sinDiligenciar}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Reportados para cancelación
              </Typography>
              <Typography variant="h5" color="error.main">
                {mv.totalCancelaciones}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Aprendices registrados en el periodo
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Condicionamientos sin levantar
              </Typography>
              <Typography variant="h5" color="warning.dark">
                {mv.totalCondicionamientos}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Con análisis del vocero: {mv.conAnalisis} fichas
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Soportes OneDrive del vocero
              </Typography>
              <Typography variant="h5" color="secondary">
                {mv.soportesVerificados} verif.
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Pend.: {mv.soportesPendientes} · Dev.: {mv.soportesDevueltos}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between' }}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField
            size="small"
            label="Buscar ficha, programa o vocero"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            sx={{ minWidth: { xs: '100%', sm: 260 } }}
          />
          <TextField
            select
            size="small"
            label="Estado del informe"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value as FiltroEstadoVocero)}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="TODOS">Todos ({fichas.length})</MenuItem>
            <MenuItem value="ENVIADO">Enviados ({mv.enviados})</MenuItem>
            <MenuItem value="BORRADOR">En borrador ({mv.borrador})</MenuItem>
            <MenuItem value="SIN_DILIGENCIAR">Sin diligenciar ({mv.sinDiligenciar})</MenuItem>
          </TextField>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          Mostrando {filasFiltradas.length} de {fichas.length} fichas
        </Typography>
      </Stack>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: 'grey.100' }}>
              <TableCell sx={{ width: '24%' }}><strong>Ficha / Programa</strong></TableCell>
              <TableCell sx={{ width: '18%' }}><strong>Vocero</strong></TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}><strong>Estado</strong></TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}><strong>Canc.</strong></TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}><strong>Cond.</strong></TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}><strong>Análisis</strong></TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}><strong>Soportes</strong></TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}><strong>Actualización</strong></TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}><strong>Detalle</strong></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filasFiltradas.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 4 }}>
                  <Typography variant="body2" color="text.secondary">
                    No hay fichas que coincidan con el filtro.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              filasFiltradas.map((row) => {
                const iv = row.informeVocero;
                const verif = iv?.soportesVigentes.filter((s) => s.estado === 'VERIFICADO').length ?? 0;
                const pend = iv?.soportesVigentes.filter((s) => s.estado === 'PENDIENTE').length ?? 0;
                const dev = iv?.soportesVigentes.filter((s) => s.estado === 'DEVUELTO').length ?? 0;
                const totalSops = iv?.soportesVigentes.length ?? 0;

                return (
                  <TableRow key={row.ficha.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {row.ficha.numero}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        {row.ficha.programaFormacion}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {row.vocero ? (
                        <Typography variant="body2">{row.vocero.nombreCompleto}</Typography>
                      ) : (
                        <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                          Sin vocero
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <EstadoInformeChip estado={iv ? iv.estado : 'SIN_DILIGENCIAR'} />
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: iv?.totalCancelaciones ? 700 : 400 }}>
                        {iv ? iv.totalCancelaciones : '—'}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: iv?.totalCondicionamientos ? 700 : 400 }}>
                        {iv ? iv.totalCondicionamientos : '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {iv?.tieneAnalisis ? (
                        <Chip size="small" color="success" variant="outlined" label="Diligenciado" />
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          Sin registro
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {totalSops === 0 ? (
                        <Typography variant="caption" color="text.secondary">
                          Sin vínculos
                        </Typography>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          {totalSops} ({verif}V · {pend}P · {dev}D)
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" sx={{ display: 'block' }}>
                        {formatFechaHora(iv?.updatedAt ?? null)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Button
                        component={Link}
                        href={`/instructor/fichas/${row.ficha.id}/vocero?periodoId=${periodo.id}`}
                        size="small"
                        variant="outlined"
                        startIcon={<VisibilityIcon />}
                      >
                        Ver detalle
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
}
