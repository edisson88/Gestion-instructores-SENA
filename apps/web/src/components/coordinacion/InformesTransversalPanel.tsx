'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Divider,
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
import {
  EstadoInformeChip,
  EstadoSoporteChip,
  formatFechaHora,
  RolAsignacionChip,
} from '@/components/StatusChips';
import type { CoordinacionDashboardResponse, EstadoDiligenciamiento } from '@/lib/types';

type FiltroEstado = 'TODOS' | EstadoDiligenciamiento;

interface Props {
  dashboard: CoordinacionDashboardResponse | null;
}

export function InformesTransversalPanel({ dashboard }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('TODOS');

  const mt = dashboard?.metricasTransversal;
  const periodo = dashboard?.periodo;
  const informes = dashboard?.informesTransversal ?? [];
  const analisis = dashboard?.analisisTransversal ?? [];

  const informesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return informes.filter((row) => {
      if (filtroEstado !== 'TODOS' && row.estado !== filtroEstado) return false;
      if (!q) return true;
      return (
        row.ficha.numero.toLowerCase().includes(q) ||
        row.ficha.programaFormacion.toLowerCase().includes(q) ||
        row.instructor.nombreCompleto.toLowerCase().includes(q)
      );
    });
  }, [informes, busqueda, filtroEstado]);

  if (!periodo || !mt) {
    return <Alert severity="info">No hay periodos de reporte creados aún.</Alert>;
  }

  return (
    <Stack spacing={3}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Informes por ficha (Transv./Compl./E.Prod.)
              </Typography>
              <Typography variant="h5" color="secondary">
                {mt.diligenciados} / {mt.totalAsignaciones}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Enviados: {mt.enviados} · Borrador: {mt.borrador} · Sin diligenciar: {mt.sinDiligenciar}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Aprendices pendientes de evidencia
              </Typography>
              <Typography variant="h5" color="warning.dark">
                {mt.totalAprendicesPendientes}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Reportados en el periodo
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Análisis generales del periodo
              </Typography>
              <Typography variant="h5" color="secondary">
                {mt.analisisEnviados} / {mt.totalInstructores}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Borrador: {mt.analisisBorrador} · Sin diligenciar: {mt.analisisSinDiligenciar}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">
                Soportes OneDrive
              </Typography>
              <Typography variant="h5" color="secondary">
                {mt.soportesVerificados} verif.
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Pend.: {mt.soportesPendientes} · Dev.: {mt.soportesDevueltos}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Stack spacing={1.5}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.5}
          sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between' }}
        >
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              size="small"
              label="Buscar ficha, programa o instructor"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 260 } }}
            />
            <TextField
              select
              size="small"
              label="Estado del informe"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value as FiltroEstado)}
              sx={{ minWidth: 200 }}
            >
              <MenuItem value="TODOS">Todos ({informes.length})</MenuItem>
              <MenuItem value="ENVIADO">Enviados ({mt.enviados})</MenuItem>
              <MenuItem value="BORRADOR">En borrador ({mt.borrador})</MenuItem>
              <MenuItem value="SIN_DILIGENCIAR">Sin diligenciar ({mt.sinDiligenciar})</MenuItem>
            </TextField>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Mostrando {informesFiltrados.length} de {informes.length} asignaciones
          </Typography>
        </Stack>

        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'grey.100' }}>
                <TableCell sx={{ width: '24%' }}><strong>Ficha / Programa</strong></TableCell>
                <TableCell sx={{ width: '18%' }}><strong>Instructor</strong></TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}><strong>Rol</strong></TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}><strong>Estado</strong></TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}><strong>Pend. evid.</strong></TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}><strong>Soportes</strong></TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}><strong>Actualización</strong></TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}><strong>Detalle</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {informesFiltrados.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                    <Typography variant="body2" color="text.secondary">
                      {informes.length === 0
                        ? 'No hay asignaciones de Transversal, Complementario ni Etapa Productiva en este periodo.'
                        : 'No hay registros que coincidan con el filtro.'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                informesFiltrados.map((row) => {
                  const verif = row.soportesVigentes.filter((s) => s.estado === 'VERIFICADO').length;
                  const pend = row.soportesVigentes.filter((s) => s.estado === 'PENDIENTE').length;
                  const dev = row.soportesVigentes.filter((s) => s.estado === 'DEVUELTO').length;
                  return (
                    <TableRow key={`${row.ficha.id}-${row.instructor.id}`} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {row.ficha.numero}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          {row.ficha.programaFormacion}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{row.instructor.nombreCompleto}</Typography>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                          {row.roles.map((r) => (
                            <RolAsignacionChip key={r} rol={r} />
                          ))}
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <EstadoInformeChip estado={row.estado} />
                      </TableCell>
                      <TableCell align="right">
                        <Typography variant="body2" sx={{ fontWeight: row.totalAprendicesPendientes ? 700 : 400 }}>
                          {row.estado === 'SIN_DILIGENCIAR' ? '—' : row.totalAprendicesPendientes}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {row.soportesVigentes.length === 0 ? (
                          <Typography variant="caption" color="text.secondary">
                            Sin vínculos
                          </Typography>
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            {row.soportesVigentes.length} ({verif}V · {pend}P · {dev}D)
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption">{formatFechaHora(row.updatedAt)}</Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Button
                          component={Link}
                          href={`/instructor/fichas/${row.ficha.id}/transversal?periodoId=${periodo.id}&instructorId=${row.instructor.id}`}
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

      <Divider />

      <Stack spacing={1.5}>
        <Typography variant="subtitle1" color="secondary" sx={{ fontWeight: 600 }}>
          Análisis general por periodo (uno por instructor)
        </Typography>
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'grey.100' }}>
                <TableCell><strong>Instructor</strong></TableCell>
                <TableCell><strong>Roles en el periodo</strong></TableCell>
                <TableCell align="right"><strong>Fichas</strong></TableCell>
                <TableCell><strong>Estado análisis</strong></TableCell>
                <TableCell><strong>Soporte OneDrive</strong></TableCell>
                <TableCell><strong>Última actualización</strong></TableCell>
                <TableCell align="right"><strong>Detalle</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {analisis.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 3 }}>
                    <Typography variant="body2" color="text.secondary">
                      No hay instructores con roles Transversal, Complementario o Etapa Productiva en este periodo.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                analisis.map((a) => (
                  <TableRow key={a.instructor.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {a.instructor.nombreCompleto}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {a.instructor.email}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                        {a.roles.map((r) => (
                          <RolAsignacionChip key={r} rol={r} />
                        ))}
                      </Stack>
                    </TableCell>
                    <TableCell align="right">{a.totalFichas}</TableCell>
                    <TableCell>
                      <EstadoInformeChip estado={a.estado} />
                    </TableCell>
                    <TableCell>
                      <EstadoSoporteChip estado={a.soporteVigente?.estado ?? null} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption">{formatFechaHora(a.updatedAt)}</Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Button
                        component={Link}
                        href={`/instructor/analisis-transversal?periodoId=${periodo.id}&instructorId=${a.instructor.id}`}
                        size="small"
                        variant="outlined"
                        startIcon={<VisibilityIcon />}
                      >
                        Ver detalle
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Stack>
    </Stack>
  );
}
