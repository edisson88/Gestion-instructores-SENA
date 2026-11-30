'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import FilterAltOffIcon from '@mui/icons-material/FilterAltOff';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, ApiError } from '@/lib/api';
import type {
  CoordinacionDashboardResponse,
  CoordinacionFichaRow,
  HistorialEstadisticaFichaResponse,
} from '@/lib/types';

const COLORS = {
  navy: '#00324D',
  green: '#39A900',
  greenDark: '#2B8000',
  teal: '#00897B',
  amber: '#ED6C02',
  red: '#D32F2F',
  slate: '#64748B',
  grayLight: '#CBD5E1',
};

function extraerTagsRolFuente(row: CoordinacionFichaRow): string[] {
  if (!row.vocero) return ['SIN_VOCERO'];
  const raw = row.vocero.rolFuente?.trim();
  if (!raw) return ['SIN_ROL_FUENTE'];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function labelRolFuente(tag: string): string {
  if (tag === 'SIN_VOCERO') return 'Sin vocero asignado';
  if (tag === 'SIN_ROL_FUENTE') return 'Sin rol fuente';
  if (tag === 'SIN_ASIGNAR') return 'Sin asignar (en fuente)';
  return tag;
}

function pct(parte: number, total: number): string {
  if (!total || total <= 0) return '—';
  return `${((parte / total) * 100).toFixed(1)}%`;
}

function truncar(texto: string, max = 30): string {
  return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto;
}

interface Props {
  dashboard: CoordinacionDashboardResponse | null;
}

export function DashboardBiPanel({ dashboard }: Props) {
  const [programa, setPrograma] = useState('');
  const [rolFuente, setRolFuente] = useState('');
  const [fichaId, setFichaId] = useState('');

  // Evolución histórica cuando se selecciona una ficha
  const [historial, setHistorial] = useState<HistorialEstadisticaFichaResponse | null>(null);
  const [histLoading, setHistLoading] = useState(false);
  const [histError, setHistError] = useState<string | null>(null);

  const fichas = dashboard?.fichas ?? [];

  // Opciones dinámicas de filtros
  const programasDisponibles = useMemo(() => {
    const set = new Set<string>();
    for (const r of fichas) set.add(r.ficha.programaFormacion);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [fichas]);

  const rolesFuenteDisponibles = useMemo(() => {
    const set = new Set<string>();
    for (const r of fichas) {
      for (const tag of extraerTagsRolFuente(r)) set.add(tag);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [fichas]);

  // Fichas filtradas por programa + rolFuente (para selector en cascada)
  const fichasPorProgramaYRol = useMemo(() => {
    return fichas.filter((r) => {
      if (programa && r.ficha.programaFormacion !== programa) return false;
      if (rolFuente && !extraerTagsRolFuente(r).includes(rolFuente)) return false;
      return true;
    });
  }, [fichas, programa, rolFuente]);

  // Si la ficha seleccionada ya no pertenece al subconjunto, limpiarla
  useEffect(() => {
    if (fichaId && !fichasPorProgramaYRol.some((r) => r.ficha.id === fichaId)) {
      setFichaId('');
    }
  }, [fichaId, fichasPorProgramaYRol]);

  // Conjunto final filtrado
  const filtradas = useMemo(() => {
    if (!fichaId) return fichasPorProgramaYRol;
    return fichasPorProgramaYRol.filter((r) => r.ficha.id === fichaId);
  }, [fichasPorProgramaYRol, fichaId]);

  // Cargar evolución histórica cuando se selecciona una ficha
  useEffect(() => {
    if (!fichaId) {
      setHistorial(null);
      setHistError(null);
      return;
    }
    let cancelado = false;
    setHistLoading(true);
    setHistError(null);
    api
      .historialEstadisticasFicha(fichaId)
      .then((res) => {
        if (!cancelado) setHistorial(res);
      })
      .catch((err) => {
        if (!cancelado) {
          setHistError(err instanceof ApiError ? err.message : 'No fue posible cargar el historial.');
        }
      })
      .finally(() => {
        if (!cancelado) setHistLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [fichaId]);

  // KPIs agregados sobre las fichas filtradas
  const kpis = useMemo(() => {
    let matriculados = 0;
    let enFormacion = 0;
    let participando = 0;
    let retirados = 0;
    let cancelados = 0;
    let enProceso = 0;
    let actualizadas = 0;

    let juiciosEnviados = 0;
    let juiciosBorrador = 0;
    let juiciosSin = 0;

    let vocEnviados = 0;
    let vocBorrador = 0;
    let vocSin = 0;
    let totalCancVocero = 0;
    let totalCondVocero = 0;

    for (const r of filtradas) {
      const lb = r.lineaBase;
      if (lb) {
        matriculados += lb.matriculados ?? 0;
        enFormacion += lb.enFormacion ?? 0;
        participando += lb.participando ?? 0;
        retirados += lb.retirados ?? 0;
        cancelados += lb.cancelados ?? 0;
        enProceso += lb.enProcesoCancelacion ?? 0;
        if (lb.estadoRevision === 'REVISADO') actualizadas++;
      }

      if (r.estadoDiligenciamiento === 'ENVIADO') juiciosEnviados++;
      else if (r.estadoDiligenciamiento === 'BORRADOR') juiciosBorrador++;
      else juiciosSin++;

      const iv = r.informeVocero;
      if (!iv) vocSin++;
      else if (iv.estado === 'ENVIADO') vocEnviados++;
      else vocBorrador++;
      if (iv) {
        totalCancVocero += iv.totalCancelaciones;
        totalCondVocero += iv.totalCondicionamientos;
      }
    }

    return {
      totalFichas: filtradas.length,
      actualizadas,
      matriculados,
      enFormacion,
      participando,
      retirados,
      cancelados,
      enProceso,
      juiciosEnviados,
      juiciosBorrador,
      juiciosSin,
      vocEnviados,
      vocBorrador,
      vocSin,
      totalCancVocero,
      totalCondVocero,
    };
  }, [filtradas]);

  // Datos para Donut de distribución de aprendices
  const datosDistribucion = useMemo(
    () =>
      [
        { name: 'En formación', value: kpis.enFormacion, color: COLORS.green },
        { name: 'Cancelados', value: kpis.cancelados, color: COLORS.red },
        { name: 'Retirados', value: kpis.retirados, color: COLORS.slate },
        { name: 'En proc. canc.', value: kpis.enProceso, color: COLORS.amber },
      ].filter((d) => d.value > 0),
    [kpis],
  );

  // Datos para Barras de cumplimiento de informes
  const datosCumplimiento = useMemo(
    () => [
      {
        modulo: 'Juicios SOFIA',
        Enviados: kpis.juiciosEnviados,
        Borrador: kpis.juiciosBorrador,
        'Sin diligenciar': kpis.juiciosSin,
      },
      {
        modulo: 'Informe Vocero',
        Enviados: kpis.vocEnviados,
        Borrador: kpis.vocBorrador,
        'Sin diligenciar': kpis.vocSin,
      },
      {
        modulo: 'Estadísticas ficha',
        Enviados: kpis.actualizadas,
        Borrador: 0,
        'Sin diligenciar': Math.max(0, kpis.totalFichas - kpis.actualizadas),
      },
    ],
    [kpis],
  );

  // Datos comparativos: por Programa (vista general) o por Ficha (cuando se filtra programa)
  const vistaPorFicha = Boolean(programa) || filtradas.length <= 8;

  const datosComparativo = useMemo(() => {
    if (vistaPorFicha) {
      return filtradas.map((r) => ({
        etiqueta: `Ficha ${r.ficha.numero}`,
        nombreCompleto: `${r.ficha.numero} — ${r.ficha.programaFormacion}`,
        Matriculados: r.lineaBase?.matriculados ?? 0,
        'En formación': r.lineaBase?.enFormacion ?? 0,
        Participando: r.lineaBase?.participando ?? 0,
        Cancelados: r.lineaBase?.cancelados ?? 0,
      }));
    }

    const porProg = new Map<
      string,
      { programa: string; Matriculados: number; 'En formación': number; Participando: number; Cancelados: number }
    >();
    for (const r of filtradas) {
      const p = r.ficha.programaFormacion;
      const cur = porProg.get(p) ?? {
        programa: p,
        Matriculados: 0,
        'En formación': 0,
        Participando: 0,
        Cancelados: 0,
      };
      cur.Matriculados += r.lineaBase?.matriculados ?? 0;
      cur['En formación'] += r.lineaBase?.enFormacion ?? 0;
      cur.Participando += r.lineaBase?.participando ?? 0;
      cur.Cancelados += r.lineaBase?.cancelados ?? 0;
      porProg.set(p, cur);
    }

    return Array.from(porProg.values())
      .sort((a, b) => b.Matriculados - a.Matriculados)
      .map((item) => ({
        etiqueta: truncar(item.programa, 32),
        nombreCompleto: item.programa,
        Matriculados: item.Matriculados,
        'En formación': item['En formación'],
        Participando: item.Participando,
        Cancelados: item.Cancelados,
      }));
  }, [filtradas, vistaPorFicha]);

  // Serie temporal para evolución histórica de una ficha
  const datosEvolucion = useMemo(() => {
    if (!historial) return [];
    return historial.puntos.map((p, idx) => {
      const fecha = p.fechaCorte ?? p.fechaRegistro.slice(0, 10);
      return {
        punto: `${fecha} (#${idx + 1})`,
        Matriculados: p.matriculados ?? 0,
        'En formación': p.enFormacion ?? 0,
        Participando: p.participando ?? 0,
        Cancelados: p.cancelados ?? 0,
        Retirados: p.retirados ?? 0,
        'En proc. canc.': p.enProcesoCancelacion ?? 0,
      };
    });
  }, [historial]);

  if (!dashboard?.periodo) {
    return (
      <Alert severity="info">
        No hay periodos de reporte configurados para mostrar el Dashboard BI.
      </Alert>
    );
  }

  const hayFiltros = Boolean(programa || rolFuente || fichaId);
  const limpiarFiltros = () => {
    setPrograma('');
    setRolFuente('');
    setFichaId('');
  };

  const alturaComparativo = Math.max(280, datosComparativo.length * 42);

  return (
    <Stack spacing={2.5}>
      {/* Barra de filtros tipo Power BI (Slicers) */}
      <Card variant="outlined" sx={{ bgcolor: 'grey.50' }}>
        <CardContent sx={{ py: 2, '&:last-child': { pb: 2 } }}>
          <Stack spacing={1.5}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
            >
              <Typography variant="subtitle2" color="secondary" sx={{ fontWeight: 700 }}>
                Filtros interactivos — Periodo {dashboard.periodo.codigo}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Chip
                  size="small"
                  color="secondary"
                  variant="outlined"
                  label={`Analizando ${filtradas.length} de ${fichas.length} fichas`}
                />
                {hayFiltros && (
                  <Button
                    size="small"
                    variant="text"
                    startIcon={<FilterAltOffIcon />}
                    onClick={limpiarFiltros}
                  >
                    Limpiar filtros
                  </Button>
                )}
              </Stack>
            </Stack>

            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  select
                  size="small"
                  label="Programa de formación"
                  value={programa}
                  onChange={(e) => setPrograma(e.target.value)}
                  fullWidth
                  sx={{ bgcolor: 'background.paper' }}
                >
                  <MenuItem value="">Todos los programas ({programasDisponibles.length})</MenuItem>
                  {programasDisponibles.map((p) => (
                    <MenuItem key={p} value={p}>
                      {p}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  select
                  size="small"
                  label="Tipo de rol fuente del vocero"
                  value={rolFuente}
                  onChange={(e) => setRolFuente(e.target.value)}
                  fullWidth
                  sx={{ bgcolor: 'background.paper' }}
                >
                  <MenuItem value="">Todos los roles fuente</MenuItem>
                  {rolesFuenteDisponibles.map((rf) => (
                    <MenuItem key={rf} value={rf}>
                      {labelRolFuente(rf)}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  select
                  size="small"
                  label="Ficha específica (activa evolución histórica)"
                  value={fichaId}
                  onChange={(e) => setFichaId(e.target.value)}
                  fullWidth
                  sx={{ bgcolor: 'background.paper' }}
                >
                  <MenuItem value="">Todas las fichas ({fichasPorProgramaYRol.length})</MenuItem>
                  {fichasPorProgramaYRol.map((r) => (
                    <MenuItem key={r.ficha.id} value={r.ficha.id}>
                      {r.ficha.numero} — {truncar(r.ficha.programaFormacion, 36)}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
          </Stack>
        </CardContent>
      </Card>

      {filtradas.length === 0 ? (
        <Alert severity="info">
          No hay fichas que coincidan con la combinación de filtros seleccionada.
        </Alert>
      ) : (
        <>
          {/* KPIs principales */}
          <Grid container spacing={2}>
            <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
              <Card sx={{ height: '100%', borderTop: `3px solid ${COLORS.navy}` }}>
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Typography variant="caption" color="text.secondary">
                    Matriculados
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: COLORS.navy }}>
                    {kpis.matriculados}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {kpis.totalFichas} fichas · {kpis.actualizadas} actualizadas
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
              <Card sx={{ height: '100%', borderTop: `3px solid ${COLORS.green}` }}>
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Typography variant="caption" color="text.secondary">
                    En formación
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: COLORS.green }}>
                    {kpis.enFormacion}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Retención: {pct(kpis.enFormacion, kpis.matriculados)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
              <Card sx={{ height: '100%', borderTop: `3px solid ${COLORS.teal}` }}>
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Typography variant="caption" color="text.secondary">
                    Participando
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: COLORS.teal }}>
                    {kpis.participando}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Sobre activos: {pct(kpis.participando, kpis.enFormacion)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
              <Card sx={{ height: '100%', borderTop: `3px solid ${COLORS.red}` }}>
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Typography variant="caption" color="text.secondary">
                    Cancelados + Retirados
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: COLORS.red }}>
                    {kpis.cancelados + kpis.retirados}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {pct(kpis.cancelados + kpis.retirados, kpis.matriculados)} ({kpis.cancelados}C · {kpis.retirados}R)
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
              <Card sx={{ height: '100%', borderTop: `3px solid ${COLORS.amber}` }}>
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Typography variant="caption" color="text.secondary">
                    En proc. cancelación
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: COLORS.amber }}>
                    {kpis.enProceso}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Vocero: {kpis.totalCancVocero} canc. · {kpis.totalCondVocero} cond.
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 6, sm: 4, lg: 2 }}>
              <Card sx={{ height: '100%', borderTop: `3px solid ${COLORS.slate}` }}>
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Typography variant="caption" color="text.secondary">
                    Informes enviados
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700, color: COLORS.navy, mt: 0.5 }}>
                    {kpis.juiciosEnviados} / {kpis.totalFichas}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    SOFIA: {kpis.juiciosEnviados} · Vocero: {kpis.vocEnviados}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Evolución histórica (visible al seleccionar una ficha específica) */}
          {fichaId && (
            <Card>
              <CardContent>
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                    <Box>
                      <Typography variant="subtitle1" color="secondary" sx={{ fontWeight: 700 }}>
                        Evolución histórica de la ficha {historial?.ficha.numero ?? ''}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Serie cronológica generada automáticamente con cada actualización de estadísticas.
                      </Typography>
                    </Box>
                    {historial && (
                      <Chip size="small" variant="outlined" label={`${historial.puntos.length} corte(s) registrado(s)`} />
                    )}
                  </Stack>

                  {histLoading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                      <CircularProgress size={28} />
                    </Box>
                  ) : histError ? (
                    <Alert severity="error">{histError}</Alert>
                  ) : datosEvolucion.length === 0 ? (
                    <Alert severity="info">Esta ficha aún no tiene cortes registrados en el historial.</Alert>
                  ) : (
                    <Box sx={{ width: '100%', height: 280 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={datosEvolucion} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis dataKey="punto" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Legend />
                          <Line type="monotone" dataKey="Matriculados" stroke={COLORS.navy} strokeWidth={2} />
                          <Line type="monotone" dataKey="En formación" stroke={COLORS.green} strokeWidth={2.5} />
                          <Line type="monotone" dataKey="Participando" stroke={COLORS.teal} strokeWidth={2} />
                          <Line type="monotone" dataKey="Cancelados" stroke={COLORS.red} strokeWidth={2} />
                          <Line type="monotone" dataKey="En proc. canc." stroke={COLORS.amber} strokeWidth={2} strokeDasharray="4 4" />
                        </LineChart>
                      </ResponsiveContainer>
                    </Box>
                  )}
                </Stack>
              </CardContent>
            </Card>
          )}

          {/* Fila de gráficas: Distribución + Cumplimiento */}
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, md: 5 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Typography variant="subtitle1" color="secondary" sx={{ fontWeight: 700, mb: 0.5 }}>
                    Distribución de aprendices
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                    Proporción entre activos en formación, cancelados, retirados y en proceso de cancelación.
                  </Typography>
                  {datosDistribucion.length === 0 ? (
                    <Alert severity="info">Sin cifras de línea base en la selección actual.</Alert>
                  ) : (
                    <Box sx={{ width: '100%', height: 280 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={datosDistribucion}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={62}
                            outerRadius={98}
                            paddingAngle={2}
                          >
                            {datosDistribucion.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend verticalAlign="bottom" height={36} />
                        </PieChart>
                      </ResponsiveContainer>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, md: 7 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Typography variant="subtitle1" color="secondary" sx={{ fontWeight: 700, mb: 0.5 }}>
                    Avance de reportes y actualización por módulo
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                    Cantidad de fichas enviadas/actualizadas, en borrador y pendientes de diligenciamiento.
                  </Typography>
                  <Box sx={{ width: '100%', height: 280 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={datosCumplimiento} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="modulo" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="Enviados" stackId="a" fill={COLORS.green} radius={[0, 0, 0, 0]} />
                        <Bar dataKey="Borrador" stackId="a" fill={COLORS.amber} />
                        <Bar dataKey="Sin diligenciar" stackId="a" fill={COLORS.grayLight} radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Comparativo por Programa o por Ficha */}
          <Card>
            <CardContent>
              <Typography variant="subtitle1" color="secondary" sx={{ fontWeight: 700, mb: 0.5 }}>
                {vistaPorFicha
                  ? 'Comparativo de aprendices por ficha'
                  : 'Comparativo de aprendices por programa de formación'}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                Matriculados, En formación, Participando y Cancelados según los filtros activos.
              </Typography>
              <Box sx={{ width: '100%', height: alturaComparativo }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={datosComparativo}
                    layout="vertical"
                    margin={{ top: 5, right: 24, left: 10, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" tick={{ fontSize: 12 }} />
                    <YAxis type="category" dataKey="etiqueta" width={210} tick={{ fontSize: 11 }} />
                    <Tooltip
                      labelFormatter={(_label, payload) =>
                        (payload?.[0]?.payload as { nombreCompleto?: string } | undefined)?.nombreCompleto ??
                        String(_label)
                      }
                    />
                    <Legend />
                    <Bar dataKey="Matriculados" fill={COLORS.navy} barSize={10} />
                    <Bar dataKey="En formación" fill={COLORS.green} barSize={10} />
                    <Bar dataKey="Participando" fill={COLORS.teal} barSize={10} />
                    <Bar dataKey="Cancelados" fill={COLORS.red} barSize={10} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </>
      )}
    </Stack>
  );
}
