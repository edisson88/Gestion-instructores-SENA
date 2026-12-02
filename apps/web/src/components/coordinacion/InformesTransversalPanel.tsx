'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Box,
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

  const fichasAgrupadas = useMemo(() => {
    const map = new Map<
      string,
      {
        ficha: (typeof informes)[number]['ficha'];
        registros: typeof informes;
        ultimaActualizacion: string | null;
      }
    >();

    for (const row of informes) {
      const actual = map.get(row.ficha.id);
      if (actual) {
        actual.registros.push(row);
        if (
          row.updatedAt &&
          (!actual.ultimaActualizacion || row.updatedAt > actual.ultimaActualizacion)
        ) {
          actual.ultimaActualizacion = row.updatedAt;
        }
      } else {
        map.set(row.ficha.id, {
          ficha: row.ficha,
          registros: [row],
          ultimaActualizacion: row.updatedAt ?? null,
        });
      }
    }

    return Array.from(map.values());
  }, [informes]);

  const fichasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return fichasAgrupadas.filter((grupo) => {
      if (filtroEstado !== 'TODOS' && !grupo.registros.some((r) => r.estado === filtroEstado)) {
        return false;
      }
      if (!q) return true;
      return (
        grupo.ficha.numero.toLowerCase().includes(q) ||
        grupo.ficha.programaFormacion.toLowerCase().includes(q) ||
        grupo.registros.some((r) => r.instructor.nombreCompleto.toLowerCase().includes(q))
      );
    });
  }, [fichasAgrupadas, busqueda, filtroEstado]);

  if (!periodo || !mt) {
    return <Alert severity="info">No hay periodos de reporte creados aún.</Alert>;
  }

  return (
    <Stack spacing={3}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 4 }}>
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

        <Grid size={{ xs: 12, sm: 4 }}>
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

        <Grid size={{ xs: 12, sm: 4 }}>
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
              <MenuItem value="TODOS">Todas las fichas ({fichasAgrupadas.length})</MenuItem>
              <MenuItem value="ENVIADO">Con enviados</MenuItem>
              <MenuItem value="BORRADOR">Con borrador</MenuItem>
              <MenuItem value="SIN_DILIGENCIAR">Con pendientes</MenuItem>
            </TextField>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Mostrando {fichasFiltradas.length} de {fichasAgrupadas.length} fichas ({informes.length} asignaciones)
          </Typography>
        </Stack>

        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'grey.100' }}>
                <TableCell sx={{ width: '22%' }}><strong>Ficha / Programa</strong></TableCell>
                <TableCell><strong>Instructores asignados, rol y estado</strong></TableCell>
                <TableCell sx={{ width: '16%', whiteSpace: 'nowrap' }}><strong>Actualización</strong></TableCell>
                <TableCell align="right" sx={{ width: '12%', whiteSpace: 'nowrap' }}><strong>Detalle</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {fichasFiltradas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 4 }}>
                    <Typography variant="body2" color="text.secondary">
                      {fichasAgrupadas.length === 0
                        ? 'No hay asignaciones de Transversal, Complementario ni Etapa Productiva en este periodo.'
                        : 'No hay fichas que coincidan con el filtro.'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                fichasFiltradas.map((grupo) => (
                  <TableRow key={grupo.ficha.id} hover>
                    <TableCell sx={{ verticalAlign: 'middle', py: 1.25 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {grupo.ficha.numero}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        {grupo.ficha.programaFormacion}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ py: 1 }}>
                      <Stack
                        divider={<Divider flexItem sx={{ borderStyle: 'dashed', opacity: 0.6 }} />}
                        spacing={0.75}
                      >
                        {grupo.registros.map((reg) => (
                          <Box
                            key={reg.instructor.id}
                            sx={{
                              display: 'grid',
                              gridTemplateColumns: { xs: '1fr', md: 'minmax(220px, 1fr) 155px 125px' },
                              alignItems: 'center',
                              gap: { xs: 0.5, md: 1.5 },
                              py: 0.25,
                            }}
                          >
                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: 500,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: { md: 'nowrap' },
                              }}
                              title={reg.instructor.nombreCompleto}
                            >
                              {reg.instructor.nombreCompleto}
                            </Typography>
                            <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                              {reg.roles.map((r) => (
                                <RolAsignacionChip key={r} rol={r} />
                              ))}
                            </Stack>
                            <Box sx={{ display: 'flex', justifyContent: { xs: 'flex-start', md: 'flex-start' } }}>
                              <EstadoInformeChip estado={reg.estado} />
                            </Box>
                          </Box>
                        ))}
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                      <Typography variant="caption" color={grupo.ultimaActualizacion ? 'text.primary' : 'text.secondary'}>
                        {formatFechaHora(grupo.ultimaActualizacion)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                      <Button
                        component={Link}
                        href={`/instructor/fichas/${grupo.ficha.id}/transversal?periodoId=${periodo.id}`}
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
                <TableCell><strong>Última actualización</strong></TableCell>
                <TableCell align="right"><strong>Detalle</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {analisis.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 3 }}>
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
