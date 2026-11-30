'use client';

import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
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
  Tooltip,
  Typography,
} from '@mui/material';
import type { CoordinacionDashboardResponse, CoordinacionFichaRow } from '@/lib/types';

type FiltroEstado = 'TODAS' | 'REVISADO' | 'PENDIENTE_REVISION' | 'SIN_LINEA_BASE';

function ValorEstadistica({ valor }: { valor: number | null | undefined }) {
  if (valor === null || valor === undefined) {
    return (
      <Typography component="span" variant="body2" color="text.secondary">
        —
      </Typography>
    );
  }
  return (
    <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
      {valor}
    </Typography>
  );
}

function listaNombres(personas?: { id: string; nombreCompleto: string }[]) {
  if (!personas || personas.length === 0) return null;
  return personas.map((p) => p.nombreCompleto).join(', ');
}

interface Props {
  dashboard: CoordinacionDashboardResponse | null;
}

export function FichasEstadisticasPanel({ dashboard }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('TODAS');

  const mlb = dashboard?.metricasLineaBase;
  const fichas = dashboard?.fichas ?? [];

  const fichasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return fichas.filter((row: CoordinacionFichaRow) => {
      if (filtroEstado === 'REVISADO' && row.lineaBase?.estadoRevision !== 'REVISADO') return false;
      if (filtroEstado === 'PENDIENTE_REVISION' && row.lineaBase?.estadoRevision !== 'PENDIENTE_REVISION') {
        return false;
      }
      if (filtroEstado === 'SIN_LINEA_BASE' && row.lineaBase !== null && row.lineaBase !== undefined) {
        return false;
      }
      if (!q) return true;
      const campos = [
        row.ficha.numero,
        row.ficha.programaFormacion,
        row.ficha.nivelFormacion ?? '',
        row.vocero?.nombreCompleto ?? '',
        ...row.transversales.map((t) => t.nombreCompleto),
        ...(row.complementarios ?? []).map((c) => c.nombreCompleto),
        ...(row.etapaProductiva ?? []).map((e) => e.nombreCompleto),
      ];
      return campos.some((c) => c.toLowerCase().includes(q));
    });
  }, [fichas, busqueda, filtroEstado]);

  if (!dashboard?.periodo || !mlb) {
    return (
      <Alert severity="info">
        No hay periodos de reporte creados aún. Crea un periodo en la pestaña <strong>Fichas y periodos</strong>.
      </Alert>
    );
  }

  const tarjetasContadores = [
    {
      label: 'Matriculados',
      total: mlb.totalMatriculados,
      fichasConDato: mlb.fichasConMatriculados,
      color: 'secondary.main',
    },
    {
      label: 'En formación',
      total: mlb.totalEnFormacion,
      fichasConDato: mlb.fichasConEnFormacion,
      color: 'primary.main',
    },
    {
      label: 'Participando',
      total: mlb.totalParticipando,
      fichasConDato: mlb.fichasConParticipando,
      color: 'success.main',
    },
    {
      label: 'Retirados',
      total: mlb.totalRetirados,
      fichasConDato: mlb.fichasConRetirados,
      color: 'text.primary',
    },
    {
      label: 'Cancelados',
      total: mlb.totalCancelados,
      fichasConDato: mlb.fichasConCancelados,
      color: 'error.main',
    },
    {
      label: 'En proc. cancelación',
      total: mlb.totalEnProcesoCancelacion,
      fichasConDato: mlb.fichasConEnProcesoCancelacion,
      color: 'warning.dark',
    },
  ];

  return (
    <Stack spacing={2.5}>
      {/* Resumen general de revisión de línea base */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap' }}
      >
        <Typography variant="subtitle2" color="secondary">
          Estadísticas de fichas (línea base — separadas de Juicios SOFIA Plus)
        </Typography>
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 0.75 }}>
          <Chip size="small" label={`Total fichas: ${mlb.totalFichas}`} variant="outlined" />
          <Chip size="small" color="success" variant="outlined" label={`Actualizadas: ${mlb.revisadas}`} />
          <Chip
            size="small"
            color="warning"
            variant="outlined"
            label={`Pendientes de revisión: ${mlb.pendientesRevision}`}
          />
          {mlb.sinLineaBase > 0 && (
            <Chip size="small" label={`Sin línea base: ${mlb.sinLineaBase}`} variant="outlined" />
          )}
        </Stack>
      </Stack>

      {/* 6 tarjetas de totales agregados de la línea base */}
      <Grid container spacing={1.5}>
        {tarjetasContadores.map((item) => (
          <Grid key={item.label} size={{ xs: 6, sm: 4, md: 2 }}>
            <Card variant="outlined" sx={{ height: '100%' }}>
              <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  {item.label}
                </Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: item.color, my: 0.25 }}>
                  {item.total === null ? 'Sin datos' : item.total}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {item.fichasConDato} de {mlb.totalFichas} fichas
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Filtros de búsqueda */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between' }}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ flex: 1 }}>
          <TextField
            size="small"
            label="Buscar ficha, programa o instructor"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            sx={{ minWidth: { xs: '100%', sm: 280 } }}
          />
          <TextField
            select
            size="small"
            label="Estado de estadísticas"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value as FiltroEstado)}
            sx={{ minWidth: 210 }}
          >
            <MenuItem value="TODAS">Todas ({fichas.length})</MenuItem>
            <MenuItem value="REVISADO">Actualizadas / revisadas ({mlb.revisadas})</MenuItem>
            <MenuItem value="PENDIENTE_REVISION">Pendientes de revisión ({mlb.pendientesRevision})</MenuItem>
            <MenuItem value="SIN_LINEA_BASE">Sin línea base ({mlb.sinLineaBase})</MenuItem>
          </TextField>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          Mostrando {fichasFiltradas.length} de {fichas.length} fichas
        </Typography>
      </Stack>

      {/* Tabla de fichas, responsables y los 6 contadores */}
      <TableContainer component={Paper} variant="outlined" sx={{ width: '100%' }}>
        <Table size="small" sx={{ width: '100%' }}>
          <TableHead>
            <TableRow sx={{ bgcolor: 'grey.100' }}>
              <TableCell sx={{ width: '23%' }}>
                <strong>Ficha / Programa</strong>
              </TableCell>
              <TableCell sx={{ width: '15%' }}>
                <strong>Vocero</strong>
              </TableCell>
              <TableCell sx={{ width: '13%' }}>
                <strong>Transversal</strong>
              </TableCell>
              <TableCell sx={{ width: '14%' }}>
                <strong>Etapa productiva</strong>
              </TableCell>
              <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                <Tooltip title="Matriculados">
                  <strong>Mat.</strong>
                </Tooltip>
              </TableCell>
              <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                <Tooltip title="En formación">
                  <strong>Form.</strong>
                </Tooltip>
              </TableCell>
              <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                <Tooltip title="Participando">
                  <strong>Part.</strong>
                </Tooltip>
              </TableCell>
              <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                <Tooltip title="Retirados">
                  <strong>Ret.</strong>
                </Tooltip>
              </TableCell>
              <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                <Tooltip title="Cancelados">
                  <strong>Canc.</strong>
                </Tooltip>
              </TableCell>
              <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                <Tooltip title="En proceso de cancelación">
                  <strong>Proc.</strong>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                <strong>Estado</strong>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {fichasFiltradas.length === 0 ? (
              <TableRow>
                <TableCell colSpan={11} align="center" sx={{ py: 4 }}>
                  <Typography variant="body2" color="text.secondary">
                    {fichas.length === 0
                      ? 'No hay fichas activas registradas.'
                      : 'No hay fichas que coincidan con el filtro aplicado.'}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              fichasFiltradas.map((row) => {
                const lb = row.lineaBase;
                const transvTexto = listaNombres(row.transversales);
                const complTexto = listaNombres(row.complementarios);
                const epTexto = listaNombres(row.etapaProductiva);

                return (
                  <TableRow key={row.ficha.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {row.ficha.numero}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        {row.ficha.programaFormacion}
                      </Typography>
                      {(row.ficha.nivelFormacion || row.ficha.jornada || row.ficha.sede) && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', opacity: 0.85 }}>
                          {[row.ficha.nivelFormacion, row.ficha.jornada, row.ficha.sede].filter(Boolean).join(' · ')}
                        </Typography>
                      )}
                      {(lb?.inicioLectiva || lb?.finFicha) && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', opacity: 0.75 }}>
                          Lect.: {lb.inicioLectiva ?? '—'} → {lb.finLectiva ?? '—'} · Fin: {lb.finFicha ?? '—'}
                        </Typography>
                      )}
                    </TableCell>

                    <TableCell>
                      {row.vocero ? (
                        <Typography variant="body2">{row.vocero.nombreCompleto}</Typography>
                      ) : (
                        <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                          Sin asignar
                        </Typography>
                      )}
                    </TableCell>

                    <TableCell>
                      {transvTexto ? (
                        <Typography variant="body2">{transvTexto}</Typography>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          —
                        </Typography>
                      )}
                      {complTexto && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          Compl.: {complTexto}
                        </Typography>
                      )}
                    </TableCell>

                    <TableCell>
                      {epTexto ? (
                        <Typography variant="body2">{epTexto}</Typography>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          —
                        </Typography>
                      )}
                    </TableCell>

                    <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                      <ValorEstadistica valor={lb?.matriculados} />
                    </TableCell>
                    <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                      <ValorEstadistica valor={lb?.enFormacion} />
                    </TableCell>
                    <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                      <ValorEstadistica valor={lb?.participando} />
                    </TableCell>
                    <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                      <ValorEstadistica valor={lb?.retirados} />
                    </TableCell>
                    <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                      <ValorEstadistica valor={lb?.cancelados} />
                    </TableCell>
                    <TableCell align="right" sx={{ px: 0.75, whiteSpace: 'nowrap' }}>
                      <ValorEstadistica valor={lb?.enProcesoCancelacion} />
                    </TableCell>

                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {lb ? (
                        <Box>
                          <Tooltip
                            title={
                              lb.estadoRevision === 'REVISADO'
                                ? 'Estadísticas revisadas/actualizadas'
                                : 'Datos iniciales pendientes de revisión'
                            }
                          >
                            <Chip
                              size="small"
                              variant="outlined"
                              color={lb.estadoRevision === 'REVISADO' ? 'success' : 'warning'}
                              label={lb.estadoRevision === 'REVISADO' ? 'Actualizada' : 'Pendiente'}
                            />
                          </Tooltip>
                          {lb.fechaCorte && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                              {lb.fechaCorte}
                            </Typography>
                          )}
                        </Box>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          Sin datos
                        </Typography>
                      )}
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
